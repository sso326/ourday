/**
 * U4 admin API, under /admin/api so the admin cookie (Path=/admin) travels (C6):
 *
 *   GET  /admin/api/messages                     every message, newest first (BR4.5)
 *   POST /admin/api/messages/:messageId/hide     (BR4.2)
 *   POST /admin/api/messages/:messageId/show     (BR4.3)
 *
 * C6 requireAdmin runs before anything else; writes then check the origin (BR4.1).
 * A guest cookie never passes requireAdmin.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ADMIN_API_PREFIX, type AdminAccessApi } from '@contracts/admin-access';
import type { ServerLogger } from '../logger';
import type { ModerationService } from '../records/moderation-service';
import type { OriginCheck } from './origin';
import {
  forbiddenOrigin,
  invalidInput,
  sendError,
  sendResult,
  setU4ErrorHandler,
  U4_BODY_LIMIT,
} from './reply';

export const ADMIN_MESSAGES_PATH = `${ADMIN_API_PREFIX}/messages`;

const params = z.object({ messageId: z.string().min(1).max(100) });

export interface MessageAdminRoutesDeps {
  readonly adminAccess: AdminAccessApi;
  readonly moderation: ModerationService;
  readonly isAllowedOrigin: OriginCheck;
  readonly logger: ServerLogger;
}

export async function registerMessageAdminRoutes(
  app: FastifyInstance,
  deps: MessageAdminRoutesDeps,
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
    return admin.value.adminId;
  }

  await app.register(async (scope) => {
    setU4ErrorHandler(scope, deps.logger);

    scope.get(ADMIN_MESSAGES_PATH, async (request, reply) => {
      if ((await adminOf(request, reply, false)) === null) return reply;
      return sendResult(reply, await deps.moderation.list());
    });

    for (const action of ['hide', 'show'] as const) {
      scope.post(
        `${ADMIN_MESSAGES_PATH}/:messageId/${action}`,
        { bodyLimit: U4_BODY_LIMIT },
        async (request, reply) => {
          const adminId = await adminOf(request, reply, true);
          if (adminId === null) return reply;
          const parsed = params.safeParse(request.params);
          if (!parsed.success) return sendError(reply, invalidInput('messageId is required'));
          const { messageId } = parsed.data;
          return sendResult(
            reply,
            action === 'hide'
              ? await deps.moderation.hide(adminId, messageId)
              : await deps.moderation.show(adminId, messageId),
          );
        },
      );
    }
  });
}
