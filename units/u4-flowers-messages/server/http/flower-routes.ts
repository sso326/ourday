/**
 * U4 guest API (functional-spec "U4 API"):
 *
 *   GET  /api/flowers                 { flowers, myFlowerId, writable }       (BR5.1)
 *   POST /api/flowers                 { spotId, message? } -> { flower, alreadyPlanted }  (W2)
 *   POST /api/flowers/mine/message    { text } -> { messageId, text }         (W4)
 *
 * - C1 getGuestFromRequest runs first on every route; writes then check the origin.
 * - The body never names a guest, flower or message: any guestId, flowerId or
 *   messageId sent along is ignored, so a guest only ever writes on their own
 *   flower (BR3.2, AC4.3.4).
 * - Answers are the Result shape with cache-control no-store.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { flowerStyleSchema } from '@contracts/flower-style';
import type { GuestIdentityApi, GuestProfile } from '@contracts/guest-identity';
import type { ServerLogger } from '../logger';
import type { FlowerService } from '../records/flower-service';
import type { OriginCheck } from './origin';
import {
  forbiddenOrigin,
  invalidInput,
  sendError,
  sendResult,
  setU4ErrorHandler,
  U4_BODY_LIMIT,
} from './reply';

export const FLOWERS_PATH = '/api/flowers';
export const MY_MESSAGE_PATH = '/api/flowers/mine/message';

/** Raw text cap before clean-up, so counting never runs on a huge string. */
const RAW_TEXT_MAX = 1_000;

// Not strict: extra fields (someone else's ids) are dropped, never read.
const plantBody = z.object({
  spotId: z.string().min(1).max(32),
  flowerStyle: flowerStyleSchema.optional(),
  message: z.string().max(RAW_TEXT_MAX).nullable().optional(),
});
const messageBody = z.object({ text: z.string().max(RAW_TEXT_MAX) });

export interface FlowerRoutesDeps {
  readonly guests: Pick<GuestIdentityApi, 'getGuestFromRequest'>;
  readonly flowers: FlowerService;
  readonly isAllowedOrigin: OriginCheck;
  readonly logger: ServerLogger;
}

export async function registerFlowerRoutes(
  app: FastifyInstance,
  deps: FlowerRoutesDeps,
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
    setU4ErrorHandler(scope, deps.logger);

    scope.get(FLOWERS_PATH, async (request, reply) => {
      const guest = await guestOf(request, reply, false);
      if (!guest) return reply;
      return sendResult(reply, await deps.flowers.listForGuest(guest.guestId));
    });

    scope.post(FLOWERS_PATH, { bodyLimit: U4_BODY_LIMIT }, async (request, reply) => {
      const guest = await guestOf(request, reply, true);
      if (!guest) return reply;
      const body = plantBody.safeParse(request.body);
      if (!body.success) return sendError(reply, invalidInput('spotId is required'));
      return sendResult(
        reply,
        await deps.flowers.plant(guest, {
          spotId: body.data.spotId,
          ...(body.data.flowerStyle ? { flowerStyle: body.data.flowerStyle } : {}),
          message: body.data.message ?? undefined,
        }),
      );
    });

    scope.post(MY_MESSAGE_PATH, { bodyLimit: U4_BODY_LIMIT }, async (request, reply) => {
      const guest = await guestOf(request, reply, true);
      if (!guest) return reply;
      const body = messageBody.safeParse(request.body);
      if (!body.success) return sendError(reply, invalidInput('text is required'));
      return sendResult(reply, await deps.flowers.writeMessage(guest, body.data.text));
    });
  });
}
