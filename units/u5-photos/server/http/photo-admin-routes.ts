/**
 * U5 admin API, under /admin/api so the admin cookie (Path=/admin) travels (C6):
 *
 *   GET  /admin/api/photos?status=pending|approved|rejected
 *        -> { counts, photos, uploadsOpen }                       (W3, BR4.3)
 *   POST /admin/api/photos/:photoId/review  { to: approved|rejected }
 *        -> { photoId, status, changed }                         (BR4.2)
 *   POST /admin/api/photos/uploads          { open: boolean }
 *        -> GardenState (U3 owns the value, C2)                   (BR4.5)
 *
 * C6 requireAdmin runs before anything else; writes then check the origin (BR4.1).
 * A guest cookie never passes requireAdmin. `uploadsOpen` is read from C2 so the tab
 * can show the switch; U5 stores nothing for it.
 */
import { Readable } from 'node:stream';
import type { Result } from '@contracts/common';
import { MAX_ARCHIVE_FILES } from '../records/approved-photo-zip';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ok } from '@contracts/common';
import { ADMIN_API_PREFIX, type AdminAccessApi } from '@contracts/admin-access';
import type { GardenStateReader } from '@contracts/garden-state';
import { PHOTO_STATUSES } from '../../domain/photo-review';
import type { ServerLogger } from '../logger';
import type { PhotoReads } from '../records/photo-reads';
import type { ReviewService } from '../records/review-service';
import type { OriginCheck } from './origin';
import {
  forbiddenOrigin,
  noStore,
  invalidInput,
  sendError,
  sendResult,
  setU5ErrorHandler,
  storageUnconfigured,
  U5_JSON_BODY_LIMIT,
} from './reply';

export const ADMIN_PHOTOS_PATH = `${ADMIN_API_PREFIX}/photos`;
export const ADMIN_UPLOADS_PATH = `${ADMIN_API_PREFIX}/photos/uploads`;

const listQuery = z.object({ status: z.enum(PHOTO_STATUSES).default('pending') });
const reviewParams = z.object({ photoId: z.string().min(1).max(100) });
const reviewBody = z.object({ to: z.string().max(20) });
const uploadsBody = z.object({ open: z.boolean() });

export interface PhotoAdminRoutesDeps {
  readonly adminAccess: AdminAccessApi;
  readonly gardenState: GardenStateReader;
  /** null while U5 is off (no photo store configured). */
  readonly service: {
    readonly reads: PhotoReads;
    readonly review: ReviewService;
    readonly listExportPhotos: () => Promise<Result<readonly { photoId: string }[]>>;
    readonly exportZip: (ids: readonly string[]) => AsyncGenerator<Buffer>;
  } | null;
  readonly isAllowedOrigin: OriginCheck;
  readonly logger: ServerLogger;
}

export async function registerPhotoAdminRoutes(
  app: FastifyInstance,
  deps: PhotoAdminRoutesDeps,
): Promise<void> {
  /** The admin id, or null after an error answer was sent. */
  async function adminOf(
    request: FastifyRequest,
    reply: FastifyReply,
    write: boolean,
  ): Promise<string | null> {
    const admin = await deps.adminAccess.requireAdmin({ headers: request.headers });
    if (!admin.ok) {
      sendError(reply, admin.error);
      return null;
    }
    if (write && !deps.isAllowedOrigin(request.headers.origin)) {
      sendError(reply, forbiddenOrigin());
      return null;
    }
    if (deps.service === null) {
      sendError(reply, storageUnconfigured());
      return null;
    }
    return admin.value.adminId;
  }

  let exporting = false;
  await app.register(async (scope) => {
    setU5ErrorHandler(scope, deps.logger);

    scope.get(ADMIN_PHOTOS_PATH, async (request, reply) => {
      if ((await adminOf(request, reply, false)) === null || deps.service === null) return reply;
      const query = listQuery.safeParse(request.query);
      if (!query.success)
        return sendError(reply, invalidInput('status is pending, approved or rejected'));
      const list = await deps.service.reads.adminList(query.data.status);
      if (!list.ok) return sendResult(reply, list);
      const state = await deps.gardenState.getGardenState();
      if (!state.ok) return sendResult(reply, state);
      return sendResult(reply, ok({ ...list.value, uploadsOpen: state.value.photoUploadsOpen }));
    });

    scope.get(`${ADMIN_PHOTOS_PATH}/export.zip`, async (request, reply) => {
      if ((await adminOf(request, reply, false)) === null || deps.service === null) return reply;
      // Only the admin's own navigation is expected; block browser cross-site downloads.
      if (request.headers['sec-fetch-site'] === 'cross-site')
        return sendError(reply, forbiddenOrigin());
      if (exporting)
        return sendError(reply, {
          code: 'UPLOAD_BUSY',
          message: 'another archive is being downloaded',
          retryable: true,
        });
      exporting = true;
      const release = () => {
        exporting = false;
      };
      try {
        const listed = await deps.service.listExportPhotos();
        if (!listed.ok) {
          release();
          return sendResult(reply, listed);
        }
        if (listed.value.length > MAX_ARCHIVE_FILES) {
          release();
          return sendError(reply, {
            code: 'TOO_LARGE',
            message: 'too many photos in archive',
            retryable: false,
          });
        }
        const stream = Readable.from(
          deps.service.exportZip(listed.value.map((photo) => photo.photoId)),
        );
        stream.once('close', release);
        reply.raw.once('close', () => stream.destroy());
        return noStore(reply)
          .header('content-disposition', 'attachment; filename="ourday-approved-photos.zip"')
          .type('application/zip')
          .send(stream);
      } catch (error) {
        release();
        throw error;
      }
    });

    scope.post(ADMIN_UPLOADS_PATH, { bodyLimit: U5_JSON_BODY_LIMIT }, async (request, reply) => {
      const adminId = await adminOf(request, reply, true);
      if (adminId === null || deps.service === null) return reply;
      const body = uploadsBody.safeParse(request.body);
      if (!body.success) return sendError(reply, invalidInput('open is true or false'));
      return sendResult(reply, await deps.service.review.setUploadsOpen(adminId, body.data.open));
    });

    scope.post(
      `${ADMIN_PHOTOS_PATH}/:photoId/review`,
      { bodyLimit: U5_JSON_BODY_LIMIT },
      async (request, reply) => {
        const adminId = await adminOf(request, reply, true);
        if (adminId === null || deps.service === null) return reply;
        const params = reviewParams.safeParse(request.params);
        const body = reviewBody.safeParse(request.body);
        if (!params.success || !body.success)
          return sendError(reply, invalidInput('photoId and to are required'));
        return sendResult(
          reply,
          await deps.service.review.review(adminId, params.data.photoId, body.data.to),
        );
      },
    );
  });
}
