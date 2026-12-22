/**
 * U7 admin API, under /admin/api so the admin cookie (Path=/admin) travels (C6;
 * functional-spec.md U7 API):
 *
 *   GET  /admin/api/retention            -> BulkDeletionStatus with counts     (BR4.3 to BR4.5)
 *   POST /admin/api/retention/delete-all -> 202 BulkDeletionStatus (running)   (BR4.2, BR4.4)
 *
 * C6 requireAdmin runs first, before any read (BR5.1): no count, no status read and no
 * window read happen for anyone else. The POST then checks the origin and the empty body,
 * then the window: before closesAt it is 409 RETENTION_NOT_REACHED, `retention.delete_all.
 * refused` is logged and C7 is never called. Answers carry ids, step ids, dates and counts
 * only: no guest id, no nickname (BR5.2).
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ok, type Result } from '@contracts/common';
import { ADMIN_API_PREFIX, type AdminAccessApi } from '@contracts/admin-access';
import type { GuestDeletionStatusReader } from '@contracts/guest-deletion';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import type { GardenRecordsReader } from '@contracts/garden-records-read';
import type { PhotosReader } from '@contracts/photos-read';
import {
  bulkDeletionStatus,
  type BulkDeletionStatus,
  type DeletionCounts,
} from '../../domain/bulk-deletion-status';
import { hasClosed } from '../../domain/retention-window';
import type { Clock } from '../clock';
import type { DeleteAllJob } from '../delete-all-job';
import { errorFields, type ServerLogger } from '../logger';
import type { RetentionWindowSource } from '../retention-window-loader';
import type { OriginCheck } from './origin';
import {
  forbiddenOrigin,
  invalidInput,
  isEmptyBody,
  retentionNotReached,
  sendError,
  sendResult,
  setU7ErrorHandler,
  U7_JSON_BODY_LIMIT,
  windowUnavailable,
} from './reply';

export const RETENTION_STATUS_PATH = `${ADMIN_API_PREFIX}/retention`;
export const RETENTION_DELETE_ALL_PATH = `${ADMIN_API_PREFIX}/retention/delete-all`;

export interface RetentionAdminRoutesDeps {
  readonly adminAccess: AdminAccessApi;
  readonly guests: Pick<GuestIdentityApi, 'listGuests'>;
  readonly records: Pick<GardenRecordsReader, 'countFlowers'>;
  readonly photos: Pick<PhotosReader, 'countPhotosByGuest'>;
  readonly deletionStatus: GuestDeletionStatusReader;
  readonly windowSource: RetentionWindowSource;
  readonly job: DeleteAllJob;
  readonly isAllowedOrigin: OriginCheck;
  readonly clock: Clock;
  readonly logger: ServerLogger;
}

export async function registerRetentionAdminRoutes(
  app: FastifyInstance,
  deps: RetentionAdminRoutesDeps,
): Promise<void> {
  /** Guests, flowers and photos (pending and rejected too), or null if any read fails. */
  async function readCounts(adminId: string): Promise<DeletionCounts | null> {
    try {
      const [guests, flowers] = await Promise.all([
        deps.guests.listGuests(adminId),
        deps.records.countFlowers(),
      ]);
      if (!guests.ok || !flowers.ok) return null;
      const ids = guests.value.map((g) => g.guestId);
      const photos = await deps.photos.countPhotosByGuest(ids);
      if (!photos.ok) return null;
      const photoTotal = ids.reduce((sum, id) => sum + (photos.value[id] ?? 0), 0);
      return { guests: ids.length, flowers: flowers.value.planted, photos: photoTotal };
    } catch (error) {
      deps.logger.warn(
        { event: 'retention.counts_unavailable', ...errorFields(error) },
        'delete-all counts could not be read',
      );
      return null;
    }
  }

  async function statusFor(
    adminId: string,
    withCounts: boolean,
  ): Promise<Result<BulkDeletionStatus>> {
    const loaded = await deps.windowSource.ensure();
    if (loaded === null) return { ok: false, error: windowUnavailable() };
    const [run, counts] = await Promise.all([
      deps.deletionStatus.latestAllDeletion(),
      withCounts ? readCounts(adminId) : Promise.resolve(null),
    ]);
    if (!run.ok) return run;
    return ok(
      bulkDeletionStatus({
        window: loaded.window,
        now: deps.clock.now(),
        running: deps.job.isRunning(),
        run: run.value,
        counts,
      }),
    );
  }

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
    if (write && !isEmptyBody(request.body)) {
      sendError(reply, invalidInput('this request takes no body'));
      return null;
    }
    return admin.value.adminId;
  }

  await app.register(async (scope) => {
    setU7ErrorHandler(scope, deps.logger);

    scope.get(RETENTION_STATUS_PATH, async (request, reply) => {
      const adminId = await adminOf(request, reply, false);
      if (adminId === null) return reply;
      return sendResult(reply, await statusFor(adminId, true));
    });

    scope.post(
      RETENTION_DELETE_ALL_PATH,
      { bodyLimit: U7_JSON_BODY_LIMIT },
      async (request, reply) => {
        const adminId = await adminOf(request, reply, true);
        if (adminId === null) return reply;
        const loaded = await deps.windowSource.ensure();
        if (loaded === null) return sendError(reply, windowUnavailable());
        if (!hasClosed(loaded.window, deps.clock.now())) {
          deps.logger.warn(
            { event: 'retention.delete_all.refused', adminId, closesAt: loaded.window.closesAt },
            'delete-all before the retention end',
          );
          return sendError(reply, retentionNotReached());
        }
        deps.job.start(adminId, loaded.window.requestedOn);
        return sendResult(reply, await statusFor(adminId, false), 202);
      },
    );
  });
}
