/**
 * U6 admin API, under /admin/api so the admin cookie (Path=/admin) travels (C6):
 *
 *   GET  /admin/api/venue/frame     -> FramePool with festivalEndedAt     (BR3.4, BR7.3)
 *   POST /admin/api/venue/heartbeat -> null                               (BR3.7)
 *   GET  /admin/api/festival/status -> FestivalStatus                     (BR4.1, BR4.5, BR5.1)
 *   POST /admin/api/festival/start  -> GardenState (C2 changeMode)         (BR5.3)
 *
 * C6 requireAdmin runs before anything else; writes then check the origin (BR7.2). Write
 * bodies must be empty. The status answer also carries festivalEndedAt, the wedding date
 * and the server time, which U3's summary does not have: the mode tab needs them for the
 * Memory button condition and for counting the undo minute by the server's clock (BR4.4,
 * BR4.5), without a change to U3.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { FINALE_MS, type GardenChannelApi } from '@contracts/garden-realtime';
import { ok } from '@contracts/common';
import { ADMIN_API_PREFIX, type AdminAccessApi } from '@contracts/admin-access';
import type { GardenStateReader } from '@contracts/garden-state';
import type { FestivalReadiness } from '../../domain/readiness';
import type { Clock } from '../clock';
import type { FrameService } from '../frame-service';
import type { ServerLogger } from '../logger';
import type { StartService } from '../start-service';
import type { VenueLink, VenueLinkState } from '../venue-link';
import type { OriginCheck } from './origin';
import {
  forbiddenOrigin,
  invalidInput,
  isEmptyBody,
  sendError,
  sendResult,
  setU6ErrorHandler,
  U6_JSON_BODY_LIMIT,
} from './reply';

export const VENUE_FRAME_PATH = `${ADMIN_API_PREFIX}/venue/frame`;
export const VENUE_HEARTBEAT_PATH = `${ADMIN_API_PREFIX}/venue/heartbeat`;
export const FESTIVAL_STATUS_PATH = `${ADMIN_API_PREFIX}/festival/status`;
export const FESTIVAL_START_PATH = `${ADMIN_API_PREFIX}/festival/start`;

export interface FestivalStatus {
  readonly readiness: FestivalReadiness;
  readonly venue: VenueLinkState;
  readonly festivalEndedAt: string | null;
  readonly weddingDate: string;
  readonly serverTime: string;
}

export interface FestivalAdminRoutesDeps {
  readonly channel: Pick<GardenChannelApi, 'publish'>;
  readonly adminAccess: AdminAccessApi;
  readonly gardenState: GardenStateReader;
  readonly frames: FrameService;
  readonly start: StartService;
  readonly venueLink: VenueLink;
  readonly readiness: () => FestivalReadiness;
  readonly isAllowedOrigin: OriginCheck;
  readonly clock: Clock;
  readonly logger: ServerLogger;
}

export async function registerFestivalAdminRoutes(
  app: FastifyInstance,
  deps: FestivalAdminRoutesDeps,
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
    if (write && !isEmptyBody(request.body)) {
      sendError(reply, invalidInput('this request takes no body'));
      return null;
    }
    return admin.value.adminId;
  }

  await app.register(async (scope) => {
    setU6ErrorHandler(scope, deps.logger);

    scope.post(
      ADMIN_API_PREFIX + '/festival/finale',
      { bodyLimit: U6_JSON_BODY_LIMIT },
      async (request, reply) => {
        if ((await adminOf(request, reply, true)) === null) return reply;
        const state = await deps.gardenState.getGardenState();
        if (!state.ok) return sendError(reply, state.error);
        if (state.value.mode !== 'normal' || !state.value.festivalEndedAt)
          return sendError(reply, {
            code: 'MODE_TRANSITION_NOT_ALLOWED',
            message: 'End the festival first',
            retryable: false,
          });
        return sendResult(reply, deps.channel.publish('weddingFinale', { remainingMs: FINALE_MS }));
      },
    );

    scope.get(VENUE_FRAME_PATH, async (request, reply) => {
      if ((await adminOf(request, reply, false)) === null) return reply;
      return sendResult(reply, await deps.frames.venuePool());
    });

    scope.post(VENUE_HEARTBEAT_PATH, { bodyLimit: U6_JSON_BODY_LIMIT }, async (request, reply) => {
      const adminId = await adminOf(request, reply, true);
      if (adminId === null) return reply;
      deps.venueLink.heartbeat(adminId);
      return sendResult(reply, ok(null));
    });

    scope.get(FESTIVAL_STATUS_PATH, async (request, reply) => {
      if ((await adminOf(request, reply, false)) === null) return reply;
      const state = await deps.gardenState.getGardenState();
      if (!state.ok) return sendResult(reply, state);
      const status: FestivalStatus = {
        readiness: deps.readiness(),
        venue: deps.venueLink.state(),
        festivalEndedAt: state.value.festivalEndedAt,
        weddingDate: state.value.weddingInfo.weddingDate,
        serverTime: deps.clock.now().toISOString(),
      };
      return sendResult(reply, ok(status));
    });

    scope.post(FESTIVAL_START_PATH, { bodyLimit: U6_JSON_BODY_LIMIT }, async (request, reply) => {
      const adminId = await adminOf(request, reply, true);
      if (adminId === null) return reply;
      return sendResult(reply, await deps.start.start(adminId));
    });
  });
}
