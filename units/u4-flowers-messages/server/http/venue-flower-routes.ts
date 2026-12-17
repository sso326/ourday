/**
 * U4 flower read for the venue screen (U6 follow-up, U6 code generation plan Step 27,
 * decided by both 2026-12-17), under /admin/api so the admin cookie (Path=/admin) travels:
 *
 *   GET /admin/api/flowers    { flowers }    read only
 *
 * - C6 requireAdmin runs before anything else: a guest cookie or no login is NOT_ADMIN, an
 *   old session SESSION_EXPIRED. There is no write here, so no origin check is needed.
 * - Same data rules as the guest read and C8: a hidden message's text is never in the list
 *   (message null, BR4.4) and no guest id is in it. There is no "my flower".
 * - Answers are the Result shape with cache-control no-store.
 */
import type { FastifyInstance } from 'fastify';
import { ADMIN_API_PREFIX, type AdminAccessApi } from '@contracts/admin-access';
import type { ServerLogger } from '../logger';
import type { FlowerService } from '../records/flower-service';
import { sendError, sendResult, setU4ErrorHandler } from './reply';

export const VENUE_FLOWERS_PATH = `${ADMIN_API_PREFIX}/flowers`;

export interface VenueFlowerRoutesDeps {
  readonly adminAccess: AdminAccessApi;
  readonly flowers: Pick<FlowerService, 'listForVenue'>;
  readonly logger: ServerLogger;
}

export async function registerVenueFlowerRoutes(
  app: FastifyInstance,
  deps: VenueFlowerRoutesDeps,
): Promise<void> {
  await app.register(async (scope) => {
    setU4ErrorHandler(scope, deps.logger);

    scope.get(VENUE_FLOWERS_PATH, async (request, reply) => {
      const admin = await deps.adminAccess.requireAdmin({ headers: request.headers });
      if (!admin.ok) return sendError(reply, admin.error);
      return sendResult(reply, await deps.flowers.listForVenue());
    });
  });
}
