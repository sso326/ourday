/**
 * Photo upload (functional-spec W2, BR1.4, BR2.1 to BR2.7, BR3.1 to BR3.4). The route has
 * already checked the guest (C1 getGuestFromRequest), the origin and the multipart
 * fields; this service runs the rest in the BR1.4 order, inside the guest's queue so a
 * deletion step for the same guest waits (BR2.5):
 *
 *   same upload -> mode -> switch -> consent -> 5 per minute -> processing slot
 *   -> read the file (size, format by content) -> process -> store both files
 *   -> check the guest again (C1 getGuest) -> write the record -> count it
 *
 * The file is read only after a slot was taken, through the `readFile` the route hands
 * in. The answer never carries a photoId or a status (AC5.2.3).
 *
 * Read deadline (BR2.7): once the slot is held, the whole file must arrive within 60
 * seconds. At the deadline the read is aborted (the route stops the stream, so nothing
 * more is buffered), nothing is stored, `photos.read_timeout` is logged (warn, received
 * byte count only) and the answer is UPLOAD_BUSY (retryable). The slot is given back in
 * the one `finally` of `run`, on every path: deadline, client abort, error and success.
 * A timeout is not a saved photo, so it does not count toward 5 per minute (BR2.3).
 *
 * Undo rules: if the second file cannot be stored, the first is deleted; if the guest
 * is gone or the record cannot be written, both files are deleted; a file that cannot
 * be deleted is logged as `photos.orphan_file` (BR2.6) and removed by scope-all
 * deletion later.
 */
import { err, ok, type GuestId, type Result } from '@contracts/common';
import type { GardenStateReader } from '@contracts/garden-state';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import { detectFormat, serverAccepts } from '../../domain/photo-format';
import { FILE_READ_DEADLINE_MS } from '../../domain/photo-limits';
import type { UploadLimit } from '../../domain/upload-limit';
import type { Clock } from '../clock';
import type { PhotoProcessor } from '../image/photo-processor';
import { errorFields, type ServerLogger } from '../logger';
import { displayKey, filesOfPhoto, thumbKey, type PhotoStorage } from '../storage/photo-storage';
import { guestKey, type KeyedQueue } from './keyed-queue';
import { realSchedule, type ProcessingSlots, type Schedule } from './processing-slots';
import { ALREADY_UPLOADED, type PhotoRepository } from './photo-repository';

/** What readWithDeadline answers when the deadline came first. */
const READ_TIMED_OUT = 'timeout' as const;

export interface UploadAnswer {
  readonly alreadyUploaded: boolean;
  readonly myPendingCount: number;
}

export interface UploadRequest {
  readonly guestId: GuestId;
  readonly uploadKey: string;
  /** The consent field said "true" (BR2.1). */
  readonly consent: boolean;
  /**
   * Reads the file part. Called at most once, and only after a slot was taken.
   * When `signal` aborts (the read deadline), it must stop reading at once.
   * Errors: TOO_LARGE, INVALID_INPUT.
   */
  readonly readFile: (signal: AbortSignal) => Promise<Result<Uint8Array>>;
  /** File bytes received so far; logged at the read deadline (no other detail). */
  readonly receivedBytes: () => number;
}

export interface UploadService {
  upload(request: UploadRequest): Promise<Result<UploadAnswer>>;
}

/** Refusals logged as photos.upload_rejected (monitoring-design.md). */
const REJECTION_CODES = new Set([
  'CONSENT_REQUIRED',
  'TOO_LARGE',
  'INVALID_FORMAT',
  'RATE_LIMITED',
  'UPLOADS_CLOSED',
  'MODE_CLOSED',
]);

export function createUploadService(deps: {
  readonly repo: PhotoRepository;
  readonly storage: PhotoStorage;
  readonly processor: PhotoProcessor;
  readonly guests: Pick<GuestIdentityApi, 'getGuest'>;
  readonly gardenState: GardenStateReader;
  readonly limit: UploadLimit;
  readonly slots: ProcessingSlots;
  readonly queue: KeyedQueue;
  readonly clock: Clock;
  readonly logger: ServerLogger;
  readonly newId: () => string;
  /** The read deadline timer; tests pass a hand-driven one so nothing sleeps. */
  readonly schedule?: Schedule;
  readonly readDeadlineMs?: number;
}): UploadService {
  const { repo, storage, processor, guests, gardenState, limit, slots, queue, clock, logger } =
    deps;
  const schedule = deps.schedule ?? realSchedule;
  const readDeadlineMs = deps.readDeadlineMs ?? FILE_READ_DEADLINE_MS;

  const refuse = <T>(code: string, message: string, retryable = false): Result<T> => {
    if (REJECTION_CODES.has(code)) logger.info({ event: 'photos.upload_rejected', code });
    return err<T>(code, message, retryable);
  };

  /** Deletes stored files; one that stays is logged as an orphan (BR2.6). */
  async function removeFiles(keys: readonly string[]): Promise<void> {
    for (const objectKey of keys) {
      const removed = await storage.delete(objectKey);
      if (!removed.ok) logger.warn({ event: 'photos.orphan_file', objectKey });
    }
  }

  async function answer(guestId: string, alreadyUploaded: boolean): Promise<Result<UploadAnswer>> {
    const pending = await repo.pendingCountOf(guestId);
    if (!pending.ok) return pending;
    return ok({ alreadyUploaded, myPendingCount: pending.value });
  }

  /**
   * Reads the file, racing the deadline (BR2.7). At the deadline the signal aborts so the
   * route stops the stream; the abandoned read is never awaited and its late result,
   * value or error, is dropped. The timer is cancelled on every other path.
   */
  async function readWithDeadline(
    request: UploadRequest,
  ): Promise<Result<Uint8Array> | typeof READ_TIMED_OUT> {
    const controller = new AbortController();
    let cancel: () => void = () => undefined;
    const timedOut = new Promise<typeof READ_TIMED_OUT>((resolve) => {
      cancel = schedule(() => {
        // Settle first, so the race is decided before the aborted read can answer.
        resolve(READ_TIMED_OUT);
        controller.abort();
      }, readDeadlineMs);
    });
    const reading = request.readFile(controller.signal);
    reading.catch(() => undefined);
    try {
      return await Promise.race([reading, timedOut]);
    } finally {
      cancel();
    }
  }

  /** From reading the file to writing the record, holding a slot. */
  async function store(request: UploadRequest): Promise<Result<UploadAnswer>> {
    const { guestId, uploadKey } = request;
    const file = await readWithDeadline(request);
    if (file === READ_TIMED_OUT) {
      // Received byte count only: no guest, nickname, file name or URL (BR9.1).
      logger.warn({ event: 'photos.read_timeout', receivedBytes: request.receivedBytes() });
      return err('UPLOAD_BUSY', 'the photo did not arrive in time', true);
    }
    if (!file.ok) return refuse(file.error.code, file.error.message, file.error.retryable);
    if (!serverAccepts(detectFormat(file.value)))
      return refuse('INVALID_FORMAT', 'only JPEG and PNG pictures are accepted');
    const processed = await processor.process(file.value);
    if (!processed.ok) return refuse('INVALID_FORMAT', processed.error.message);

    const photoId = deps.newId();
    const display = await storage.put(displayKey(photoId), processed.value.display);
    if (!display.ok) return display;
    const thumb = await storage.put(thumbKey(photoId), processed.value.thumb);
    if (!thumb.ok) {
      await removeFiles([displayKey(photoId)]);
      return thumb;
    }

    // The guest may have been deleted or blocked while the photo was processed (BR2.5).
    const still = await guests.getGuest(guestId);
    if (!still.ok) {
      await removeFiles(filesOfPhoto(photoId));
      return still.error.code === 'NOT_FOUND'
        ? err('CREDENTIAL_REVOKED', 'the guest is no longer there')
        : err('INTERNAL', 'could not check the guest again', true);
    }

    const now = clock.now();
    const saved = await repo.insert({
      photoId,
      guestId,
      uploadKey,
      consentedAt: now,
      uploadedAt: now,
      width: processed.value.width,
      height: processed.value.height,
      byteSize: processed.value.display.byteLength,
    });
    if (!saved.ok) {
      await removeFiles(filesOfPhoto(photoId));
      // Another request with the same key got there first: same answer as a repeat.
      if (saved.error.code === ALREADY_UPLOADED) return answer(guestId, true);
      return saved;
    }
    limit.record(guestId, clock.monotonicMs());
    logger.info({
      event: 'photos.uploaded',
      photoId,
      guestId,
      bytes: processed.value.display.byteLength,
      width: processed.value.width,
      height: processed.value.height,
      alreadyUploaded: false,
    });
    return answer(guestId, false);
  }

  async function run(request: UploadRequest): Promise<Result<UploadAnswer>> {
    const { guestId, uploadKey } = request;
    const existing = await repo.findByUploadKey(guestId, uploadKey);
    if (!existing.ok) return existing;
    if (existing.value !== null) {
      logger.info({
        event: 'photos.uploaded',
        photoId: existing.value.photoId,
        guestId,
        alreadyUploaded: true,
      });
      return answer(guestId, true);
    }
    const state = await gardenState.getGardenState();
    if (!state.ok) return err('INTERNAL', 'garden state unavailable', true);
    if (state.value.mode === 'memory')
      return refuse('MODE_CLOSED', 'Memory Garden takes no photos');
    if (!state.value.photoUploadsOpen) return refuse('UPLOADS_CLOSED', 'photo uploads are paused');
    if (!request.consent) return refuse('CONSENT_REQUIRED', 'consent is needed for each photo');
    if (!limit.allows(guestId, clock.monotonicMs()))
      return refuse('RATE_LIMITED', 'five photos a minute', true);

    const slot = await slots.acquire();
    if (!slot.ok) {
      logger.info({ event: 'photos.busy', waitedMs: Math.round(slot.waitedMs) });
      return err('UPLOAD_BUSY', 'too many photos at once', true);
    }
    try {
      return await store(request);
    } finally {
      slot.lease.release();
    }
  }

  return {
    upload: (request) =>
      queue.run(guestKey(request.guestId), async () => {
        try {
          return await run(request);
        } catch (error) {
          logger.error({
            event: 'photos.store_failed',
            operation: 'upload',
            ...errorFields(error),
          });
          return err<UploadAnswer>('INTERNAL', 'unexpected failure in photos.upload', true);
        }
      }),
  };
}
