/**
 * Admin HTTP (functional-spec "U3 관리 API", BR1.5, BR1.8, BR1.9).
 *
 *   GET  /admin                          the admin page (the admin bundle)
 *   POST /admin/api/login                BR1.1-BR1.3
 *   POST /admin/api/logout               BR1.6
 *   GET  /admin/api/me                   { adminId, displayName }
 *   GET  /admin/api/summary              mode, photo switch, guests present
 *   POST /admin/api/garden/mode          { to }      C2 changeMode
 *   POST /admin/api/garden/mode/undo                 C2 undoModeChange
 *   POST /admin/api/garden/photo-uploads { open }    C2 setPhotoUploadsOpen
 *   GET  /admin/api/guests               C1 listGuests + C5 record counts
 *   POST /admin/api/deletions            { guestId, requestedOn }  C7, scope one only (BR4.8),
 *                                        answers { deletionId, stepsDone, stepsSkipped }
 *   GET  /admin/api/deletions            recent deletion records, with stepsSkipped (BR4.2)
 *
 * Each route checks, in an onRequest hook before the body is even read: the
 * Origin for writes (BR1.5), then requireAdmin (BR1.4) for everything except
 * login and logout. Until both pass nothing else runs: no C1 call, no count
 * function, no deletion step, no store read (BR1.9). Any other /admin path is
 * 404: there is no sign-up or password reset (BR1.8).
 *
 * Every API answer is a Result body with cache-control: no-store.
 */
import type {
  FastifyError,
  FastifyInstance,
  FastifyReply,
  FastifyRequest,
  onRequestAsyncHookHandler,
} from 'fastify';
import { z } from 'zod';
import { ADMIN_API_PREFIX, ADMIN_PAGE_PATH } from '@contracts/admin-access';
import { modeSchema, type AdminId, type AppError, type Result } from '@contracts/common';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import type { PresenceReader } from '@contracts/presence-read';
import { sortGuestsNewestFirst } from '../../domain/admin-tabs';
import type { AdminAccess } from '../access/admin-access';
import type { GuestRecordCounts } from '../console/guest-record-counts';
import type { GardenOperations } from '../garden/garden-operations';
import { errorFields, type ServerLogger } from '../logger';
import type {
  DeletionRecordRepository,
  DeletionRecordRow,
} from '../retention/deletion-record-repository';
import type { GuestDeletionRunner } from '../retention/guest-deletion';
import { adminSessionCookie, clearedAdminCookie, readAdminCookie } from './admin-cookie';
import type { OriginCheck } from './origin';

export const ADMIN_BODY_LIMIT = 4 * 1024;
export const DELETION_LIST_LIMIT = 100;

const STATUS_BY_CODE: Readonly<Record<string, number>> = {
  INVALID_INPUT: 400,
  INVALID_LOGIN: 401,
  SESSION_EXPIRED: 401,
  NOT_ADMIN: 403,
  NOT_FOUND: 404,
  MODE_TRANSITION_NOT_ALLOWED: 409,
  UNDO_WINDOW_CLOSED: 409,
  LOCKED: 429,
  LOGIN_BUSY: 429,
  STEP_FAILED: 500,
  INTERNAL: 500,
};

export interface AdminRoutesDeps {
  readonly access: AdminAccess;
  readonly garden: GardenOperations;
  readonly guests: Pick<GuestIdentityApi, 'listGuests'>;
  readonly presence: PresenceReader;
  readonly recordCounts: GuestRecordCounts;
  /** The C7 run with stepsSkipped (U3's admin API only; other Units get the C7 shape). */
  readonly runGuestDeletion: GuestDeletionRunner;
  readonly deletionRecords: Pick<DeletionRecordRepository, 'listRecent'>;
  readonly isAllowedOrigin: OriginCheck;
  /** Built admin.html. */
  readonly adminPageTemplate: string;
  readonly logger: ServerLogger;
}

const modeBody = z.strictObject({ to: modeSchema });
const photoBody = z.strictObject({ open: z.boolean() });
const undoBody = z.union([z.undefined(), z.null(), z.strictObject({})]);
const deletionBody = z.strictObject({
  guestId: z.string().min(1).max(200),
  requestedOn: z.string().max(32).nullable().optional(),
});

function noStore(reply: FastifyReply): FastifyReply {
  return reply
    .header('cache-control', 'no-store')
    .header('x-content-type-options', 'nosniff')
    .header('referrer-policy', 'no-referrer');
}

function sendError(reply: FastifyReply, error: AppError, status?: number): FastifyReply {
  return noStore(reply)
    .status(status ?? STATUS_BY_CODE[error.code] ?? 500)
    .send({ ok: false, error });
}

function sendResult<T>(reply: FastifyReply, result: Result<T>): FastifyReply {
  if (!result.ok) return sendError(reply, result.error);
  return noStore(reply)
    .status(200)
    .send({ ok: true, value: result.value ?? null });
}

const invalidInput = (message: string): AppError => ({
  code: 'INVALID_INPUT',
  retryable: false,
  message,
});

export function deletionView(row: DeletionRecordRow) {
  return {
    deletionId: row.deletionId,
    scope: row.scope,
    subjectGuestId: row.subjectGuestId,
    requestedOn: row.requestedOn,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
    stepsDone: row.stepsDone,
    stepsSkipped: row.stepsSkipped,
    failedStep: row.failedStep,
    overSevenDays: row.overSevenDays,
  };
}

export async function registerAdminRoutes(
  app: FastifyInstance,
  deps: AdminRoutesDeps,
): Promise<void> {
  const { access, garden, logger } = deps;
  const adminIds = new WeakMap<FastifyRequest, AdminId>();
  const adminIdOf = (request: FastifyRequest): AdminId => {
    const id = adminIds.get(request);
    // Unreachable: every route that reads it has the requireAdmin hook.
    if (id === undefined) throw new Error('admin route without the admin check');
    return id;
  };

  const checkOrigin: onRequestAsyncHookHandler = async (request, reply) => {
    if (!deps.isAllowedOrigin(request.headers.origin)) {
      return sendError(reply, {
        code: 'NOT_ADMIN',
        retryable: false,
        message: 'origin not allowed',
      });
    }
    return undefined;
  };

  const checkAdmin: onRequestAsyncHookHandler = async (request, reply) => {
    const result = await access.requireAdmin({ headers: request.headers });
    if (!result.ok) {
      if (result.error.code !== 'INTERNAL' && readAdminCookie(request.headers) !== null) {
        reply.header('set-cookie', clearedAdminCookie());
      }
      return sendError(reply, result.error);
    }
    adminIds.set(request, result.value.adminId);
    return undefined;
  };

  const read = { onRequest: [checkAdmin] };
  const write = { onRequest: [checkOrigin, checkAdmin], bodyLimit: ADMIN_BODY_LIMIT };
  const api = (path: string) => `${ADMIN_API_PREFIX}${path}`;

  await app.register(async (scope) => {
    // Bodies that do not parse, are too big, or have the wrong type: INVALID_INPUT.
    scope.setErrorHandler((error: FastifyError, _request, reply) => {
      const status = error.statusCode ?? 500;
      if (status >= 400 && status < 500) {
        return sendError(reply, invalidInput('malformed request'), status === 413 ? 413 : 400);
      }
      logger.error(
        { event: 'http.unhandled_error', ...errorFields(error) },
        'unhandled admin error',
      );
      return sendError(reply, { code: 'INTERNAL', retryable: true, message: 'unexpected failure' });
    });

    scope.get(ADMIN_PAGE_PATH, async (_request, reply) =>
      noStore(reply)
        .header('x-frame-options', 'DENY')
        .type('text/html; charset=utf-8')
        .send(deps.adminPageTemplate),
    );

    scope.post(
      api('/login'),
      { onRequest: [checkOrigin], bodyLimit: ADMIN_BODY_LIMIT },
      async (request, reply) => {
        const result = await access.login(request.body);
        if (!result.ok) return sendError(reply, result.error);
        reply.header('set-cookie', adminSessionCookie(result.value.secret));
        // The secret goes only into the HttpOnly cookie (BR1.3).
        return sendResult(reply, {
          ok: true,
          value: { adminId: result.value.adminId, displayName: result.value.displayName },
        });
      },
    );

    scope.post(
      api('/logout'),
      { onRequest: [checkOrigin], bodyLimit: ADMIN_BODY_LIMIT },
      async (request, reply) => {
        const result = await access.logout({ headers: request.headers });
        reply.header('set-cookie', clearedAdminCookie());
        return sendResult(reply, result);
      },
    );

    scope.get(api('/me'), read, async (request, reply) =>
      sendResult(reply, await access.me({ headers: request.headers })),
    );

    scope.get(api('/summary'), read, async (_request, reply) => {
      const state = garden.currentState();
      const presence = deps.presence.getPresenceSnapshot();
      return sendResult(reply, {
        ok: true,
        value: {
          mode: state.mode,
          photoUploadsOpen: state.photoUploadsOpen,
          modeChangedAt: state.modeChangedAt,
          undoableUntil: state.undoableUntil,
          // null when presence cannot be read: unknown, not 0.
          guestsPresent: presence.ok ? presence.value.count : null,
        },
      });
    });

    scope.post(api('/garden/mode'), write, async (request, reply) => {
      const body = modeBody.safeParse(request.body);
      if (!body.success)
        return sendError(reply, invalidInput('to must be normal, festival or memory'));
      return sendResult(reply, await garden.changeMode(adminIdOf(request), body.data.to));
    });

    scope.post(api('/garden/mode/undo'), write, async (request, reply) => {
      if (!undoBody.safeParse(request.body).success)
        return sendError(reply, invalidInput('undo takes no body'));
      return sendResult(reply, await garden.undoModeChange(adminIdOf(request)));
    });

    scope.post(api('/garden/photo-uploads'), write, async (request, reply) => {
      const body = photoBody.safeParse(request.body);
      if (!body.success) return sendError(reply, invalidInput('open must be true or false'));
      return sendResult(
        reply,
        await garden.setPhotoUploadsOpen(adminIdOf(request), body.data.open),
      );
    });

    scope.get(api('/guests'), read, async (request, reply) => {
      const listed = await deps.guests.listGuests(adminIdOf(request));
      if (!listed.ok) return sendError(reply, listed.error);
      const guests = sortGuestsNewestFirst(listed.value);
      const counted = await deps.recordCounts.countAll(guests.map((g) => g.guestId));
      return sendResult(reply, {
        ok: true,
        value: {
          columns: counted.columns,
          partial: counted.partial,
          // Nicknames are sent as data; the screen shows them as text only.
          guests: guests.map((g) => ({
            guestId: g.guestId,
            nickname: g.nickname,
            createdAt: g.createdAt,
            counts: Object.fromEntries(
              counted.columns.map((c) => [c.id, counted.counts[c.id]?.[g.guestId] ?? null]),
            ),
          })),
        },
      });
    });

    scope.post(api('/deletions'), write, async (request, reply) => {
      const body = deletionBody.safeParse(request.body);
      if (!body.success)
        return sendError(reply, invalidInput('guestId and requestedOn are required'));
      return sendResult(
        reply,
        await deps.runGuestDeletion({
          adminId: adminIdOf(request),
          scope: 'one',
          guestId: body.data.guestId,
          requestedOn: body.data.requestedOn ?? null,
        }),
      );
    });

    scope.get(api('/deletions'), read, async (_request, reply) => {
      try {
        const rows = await deps.deletionRecords.listRecent(DELETION_LIST_LIMIT);
        return sendResult(reply, { ok: true, value: { records: rows.map(deletionView) } });
      } catch (error) {
        logger.error(
          { event: 'deletion.list_failed', ...errorFields(error) },
          'deletion list failed',
        );
        return sendError(reply, {
          code: 'INTERNAL',
          retryable: true,
          message: 'deletion list failed',
        });
      }
    });
  });
}
