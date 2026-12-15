/**
 * U5 guest API:
 *
 *   GET  /api/photos   { photos, myPendingCount }                         (W1, BR5.1)
 *   POST /api/photos   multipart: uploadKey, consent, then one file
 *                      -> { alreadyUploaded, myPendingCount }              (W2)
 *
 * - C1 getGuestFromRequest runs first; the upload then checks the origin. The body
 *   never names a guest: a guestId sent along is never read (AC5.2.3).
 * - The multipart parser is registered only inside this route scope, with a 10 MB
 *   file, one file, two fields and three parts. Fastify's bodyLimit does not apply to
 *   multipart, so the whole request is bounded by these limits plus a Content-Length
 *   check of 10.5 MB when the file is about to be read.
 * - Only the two fields are read before the service runs its checks; the file stream
 *   is read only once a processing slot was taken (BR2.7), through `readFile`. When the
 *   service's 60-second read deadline aborts it, the file stream is destroyed and the
 *   request is unpiped and paused, so a stalled upload buffers nothing more.
 * - When an answer goes out before the body was read to the end, the connection is
 *   closed instead of reading the rest (`connection: close`).
 * - Answers are the Result shape with cache-control no-store.
 */
import fastifyMultipart, { type Multipart, type MultipartFile } from '@fastify/multipart';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { err, ok, type Result } from '@contracts/common';
import type { GuestIdentityApi, GuestProfile } from '@contracts/guest-identity';
import { isValidUploadKey, MAX_BODY_BYTES, MAX_FILE_BYTES } from '../../domain/photo-limits';
import type { ServerLogger } from '../logger';
import type { PhotoReads } from '../records/photo-reads';
import type { UploadService } from '../records/upload-service';
import type { OriginCheck } from './origin';
import {
  forbiddenOrigin,
  invalidInput,
  sendError,
  sendResult,
  setU5ErrorHandler,
  storageUnconfigured,
} from './reply';

export const PHOTOS_PATH = '/api/photos';

const MULTIPART_LIMITS = {
  fieldNameSize: 32,
  fieldSize: 128,
  fields: 2,
  files: 1,
  parts: 3,
  fileSize: MAX_FILE_BYTES,
  headerPairs: 50,
} as const;

export interface PhotoRoutesDeps {
  readonly guests: Pick<GuestIdentityApi, 'getGuestFromRequest'>;
  /** null while U5 is off (no photo store configured). */
  readonly service: { readonly upload: UploadService; readonly reads: PhotoReads } | null;
  readonly isAllowedOrigin: OriginCheck;
  readonly logger: ServerLogger;
}

const tooLarge = () => err<never>('TOO_LARGE', 'a photo is 10 MB at most');

/** Multipart limit errors (too many parts, files or fields) are 413s from the parser. */
function isLimitError(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return (
    typeof code === 'string' &&
    ['FST_PARTS_LIMIT', 'FST_FILES_LIMIT', 'FST_FIELDS_LIMIT'].includes(code)
  );
}

export async function registerPhotoRoutes(
  app: FastifyInstance,
  deps: PhotoRoutesDeps,
): Promise<void> {
  /** The checked guest, or null after an error answer was sent. */
  async function guestOf(
    request: FastifyRequest,
    reply: FastifyReply,
    write: boolean,
  ): Promise<GuestProfile | null> {
    const guest = await deps.guests.getGuestFromRequest({ headers: request.headers });
    if (!guest.ok) {
      sendError(reply, guest.error);
      return null;
    }
    if (write && !deps.isAllowedOrigin(request.headers.origin)) {
      sendError(reply, forbiddenOrigin());
      return null;
    }
    return guest.value;
  }

  await app.register(async (scope) => {
    setU5ErrorHandler(scope, deps.logger);
    // fastify-plugin: stays inside this scope, so no other route parses multipart.
    await scope.register(fastifyMultipart, { limits: MULTIPART_LIMITS, throwFileSizeLimit: true });

    scope.get(PHOTOS_PATH, async (request, reply) => {
      const guest = await guestOf(request, reply, false);
      if (!guest) return reply;
      if (deps.service === null) return sendError(reply, storageUnconfigured());
      return sendResult(reply, await deps.service.reads.guestCollection(guest.guestId));
    });

    scope.post(PHOTOS_PATH, async (request, reply) => {
      // Until the body is known to be read to the end, an answer closes the connection.
      let bodyDone = false;
      const answer = <T>(result: Result<T>) => {
        if (!bodyDone) reply.header('connection', 'close');
        return sendResult(reply, result);
      };

      const guest = await guestOf(request, reply, true);
      if (!guest) {
        reply.header('connection', 'close');
        return reply;
      }
      if (deps.service === null) return answer({ ok: false, error: storageUnconfigured() });
      if (!request.isMultipart()) {
        bodyDone = true;
        return sendError(reply, invalidInput('a multipart body is expected'));
      }

      const parts = request.parts({ limits: MULTIPART_LIMITS });
      /** The next part, or an error result for a parser limit. */
      const nextPart = async (): Promise<Result<Multipart | null>> => {
        try {
          const next = await parts.next();
          return ok(next.done ? null : next.value);
        } catch (error) {
          if (isLimitError(error)) return err('INVALID_INPUT', 'one photo and two fields only');
          throw error;
        }
      };
      /** A field part by name, in order (BR2.7: fields come before the file). */
      const field = async (name: string): Promise<string | null> => {
        const part = await nextPart();
        if (!part.ok || part.value === null) return null;
        const value = part.value;
        if (value.type !== 'field' || value.fieldname !== name || typeof value.value !== 'string')
          return null;
        return value.value;
      };

      const uploadKey = await field('uploadKey');
      const consent = await field('consent');
      if (uploadKey === null || consent === null || !isValidUploadKey(uploadKey)) {
        return answer(err('INVALID_INPUT', 'uploadKey and consent come first, then the photo'));
      }

      /** The file part's stream once it began; its byte count is logged at the deadline. */
      let fileStream: MultipartFile['file'] | null = null;
      /**
       * At the read deadline (BR2.7): destroy the file stream (the parser then unpipes the
       * request) and detach and pause the request itself, so nothing more is buffered.
       * The answer that follows closes the connection (`bodyDone` stays false).
       */
      const stopReading = () => {
        fileStream?.destroy(new Error('photo read deadline'));
        request.raw.unpipe();
        request.raw.pause();
      };
      const stopped = () => err<never>('UPLOAD_BUSY', 'the photo did not arrive in time', true);

      const readFile = async (signal: AbortSignal): Promise<Result<Uint8Array>> => {
        const length = Number(request.headers['content-length'] ?? 0);
        if (Number.isFinite(length) && length > MAX_BODY_BYTES) return tooLarge();
        if (signal.aborted) return stopped();
        signal.addEventListener('abort', stopReading, { once: true });
        try {
          const part = await nextPart();
          if (signal.aborted) return stopped();
          if (!part.ok) return part;
          if (part.value === null || part.value.type !== 'file')
            return err('INVALID_INPUT', 'the photo file is missing');
          fileStream = part.value.file;
          let bytes: Buffer;
          try {
            bytes = await part.value.toBuffer();
          } catch (error) {
            if (signal.aborted) return stopped();
            if ((error as { code?: unknown } | null)?.code === 'FST_REQ_FILE_TOO_LARGE')
              return tooLarge();
            throw error;
          }
          const extra = await nextPart();
          if (!extra.ok) return extra;
          if (extra.value !== null) return err('INVALID_INPUT', 'one photo only');
          bodyDone = true;
          return ok(bytes);
        } catch (error) {
          // A read stopped at the deadline ends in a parser or stream error; nobody waits for it.
          if (signal.aborted) return stopped();
          throw error;
        } finally {
          signal.removeEventListener('abort', stopReading);
        }
      };

      return answer(
        await deps.service.upload.upload({
          guestId: guest.guestId,
          uploadKey,
          consent: consent === 'true',
          readFile,
          receivedBytes: () => fileStream?.bytesRead ?? 0,
        }),
      );
    });
  });
}
