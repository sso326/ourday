/**
 * U6 guest API:
 *
 *   GET /api/festival/frame -> FramePool without festivalEndedAt     (W3, BR1.1, BR7.3)
 *
 * C1 getGuestFromRequest runs before anything is read (BR7.1). A request without guest
 * access answers C1's own code (NO_CREDENTIAL, CREDENTIAL_REVOKED, CREDENTIAL_EXPIRED,
 * 401), like U4 and U5, so the guest app handles it the same way everywhere.
 */
import type { FastifyInstance } from 'fastify';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import type { FrameService } from '../frame-service';
import type { ServerLogger } from '../logger';
import { sendError, sendResult, setU6ErrorHandler } from './reply';

export const GUEST_FRAME_PATH = '/api/festival/frame';

export interface FestivalRoutesDeps {
  readonly guests: Pick<GuestIdentityApi, 'getGuestFromRequest'>;
  readonly frames: FrameService;
  readonly logger: ServerLogger;
}

export async function registerFestivalRoutes(
  app: FastifyInstance,
  deps: FestivalRoutesDeps,
): Promise<void> {
  await app.register(async (scope) => {
    setU6ErrorHandler(scope, deps.logger);
    scope.get(GUEST_FRAME_PATH, async (request, reply) => {
      const guest = await deps.guests.getGuestFromRequest({ headers: request.headers });
      if (!guest.ok) return sendError(reply, guest.error);
      return sendResult(reply, await deps.frames.guestPool());
    });
  });
}
