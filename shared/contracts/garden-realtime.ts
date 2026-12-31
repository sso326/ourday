/**
 * C3 garden realtime channel (owner U1). Each message is published by the Unit
 * that owns the data; browser-to-server messages are presenceMove and presenceSpeak.
 *
 * Change log:
 * - sessionClosed.reason gains OPENED_ELSEWHERE (BR5.3). Shared contract change:
 *   the other person reviews the PR (team.md Way of Working).
 * - GardenChannelApi gains publish() so the data-owning Unit can send its server
 *   messages (U3 gardenStateChanged, U4 flowerPlanted and message events). Additive
 *   only (U3 functional-spec "공유 계약에 필요한 변경"); the other person reviews it.
 * - Message text length written down: 1 to 60 visible characters (U4 BR3.1, agreed
 *   2026-12-14, U4 functional design Q1, Q6). Comment only; shapes and checks unchanged.
 * - Catch-up rule gains one exception for the U6 venue screen (U6 functional design [Q7] A,
 *   "공유 계약과 다른 폴더에 필요한 변경" 4). Comment only; shapes unchanged.
 *
 * Catch-up rule (contract-summary [Q6]): a receiver that may have missed a message re-reads
 * its full state after a reconnect (every sessionReady after the first) and when the app
 * becomes visible again. Nobody re-reads on a timer, with one exception: the venue screen
 * (role venue) re-reads the garden state each time one round of the celebration frame ends,
 * so a missed gardenStateChanged is caught at the latest one round later (U6 BR3.5). Guest
 * screens still never poll.
 */
import { z } from 'zod';
import { flowerStyleSchema } from './flower-style';
import { modeSchema, ok, err, type GuestId, type Result } from './common';
import { avatarConfigSchema, type HttpRequest } from './guest-identity';

/** World size in art px: 36 x 18 tiles of 32 px (design-system-mapping.md). */
export const TILE_SIZE = 32;
export const WORLD_TILES_WIDE = 36;
export const WORLD_TILES_HIGH = 18;
export const WORLD_WIDTH = WORLD_TILES_WIDE * TILE_SIZE;
export const WORLD_HEIGHT = WORLD_TILES_HIGH * TILE_SIZE;
/** Default for the configurable maxMovesPerSecond ([F2]). */
export const DEFAULT_MAX_MOVES_PER_SECOND = 10;

export const positionSchema = z.object({
  x: z
    .number()
    .int()
    .min(0)
    .max(WORLD_WIDTH - 1),
  y: z
    .number()
    .int()
    .min(0)
    .max(WORLD_HEIGHT - 1),
});
export type Position = z.infer<typeof positionSchema>;

const guestIdSchema = z.string().min(1);

export const SESSION_CLOSED_REASONS = [
  'CREDENTIAL_REVOKED',
  'GARDEN_FULL',
  'NOT_AUTHORIZED',
  'OPENED_ELSEWHERE',
] as const;
export type SessionClosedReason = (typeof SESSION_CLOSED_REASONS)[number];

export const BUBBLE_DURATION_MS = 6_000;
export const FINALE_MS = 20_000;
export const BUBBLE_COOLDOWN_MS = 3_000;
export const BUBBLE_MAX_LENGTH = 40;
export const bubbleTextSchema = z
  .string()
  .max(160)
  .transform((text) =>
    text
      .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ')
      .replace(/\s+/gu, ' ')
      .trim(),
  )
  .refine(
    (text) =>
      text.length > 0 &&
      [...new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(text)].length <=
        BUBBLE_MAX_LENGTH,
  );

export const payloadSchemas = {
  presenceMove: positionSchema,
  presenceSpeak: z.object({ text: bubbleTextSchema }),
  presenceBubble: z.object({ guestId: guestIdSchema, text: bubbleTextSchema }),
  presenceJoined: z.object({
    guestId: guestIdSchema,
    nickname: z.string(),
    avatar: avatarConfigSchema,
    position: positionSchema,
  }),
  presenceAvatarChanged: z.object({ guestId: guestIdSchema, avatar: avatarConfigSchema }),
  presenceMoved: z.object({ guestId: guestIdSchema, position: positionSchema }),
  presenceLeft: z.object({ guestId: guestIdSchema }),
  /**
   * flowerPlanted, messageUpdated and messageShown carry message `text` of 1 to 60
   * visible characters (grapheme clusters, line breaks included), already cleaned up by
   * U4 (U4 BR3.1). U4 checks the length before it publishes; receivers show it as text.
   */
  flowerPlanted: z.object({
    flowerStyle: flowerStyleSchema.optional(),
    flowerId: z.string(),
    spotId: z.string(),
    tileX: z.number().int(),
    tileY: z.number().int(),
    guestId: guestIdSchema,
    nickname: z.string(),
    message: z.object({ messageId: z.string(), text: z.string() }).nullable(),
  }),
  messageUpdated: z.object({ messageId: z.string(), flowerId: z.string(), text: z.string() }),
  /** Never carries the message text ([F1], FR7.2). Extra fields are stripped. */
  messageHidden: z.object({ messageId: z.string(), flowerId: z.string() }),
  messageShown: z.object({ messageId: z.string(), flowerId: z.string(), text: z.string() }),
  /** Wedding info is not carried here. */
  weddingFinale: z.object({ remainingMs: z.number().int().positive().max(FINALE_MS) }),
  gardenStateChanged: z.object({
    mode: modeSchema,
    photoUploadsOpen: z.boolean(),
    modeChangedAt: z.iso.datetime(),
    undoableUntil: z.iso.datetime().nullable(),
    // Optional for older clients/test publishers; real mode updates carry it.
    festivalEndedAt: z.iso.datetime().nullable().optional(),
  }),
  sessionClosed: z.object({ reason: z.enum(SESSION_CLOSED_REASONS) }),
} as const;

export type GardenMessageType = keyof typeof payloadSchemas;
export type GardenPayload<T extends GardenMessageType> = z.infer<(typeof payloadSchemas)[T]>;

/** The message types of the garden channel. */
export const GARDEN_MESSAGE_TYPES = Object.keys(payloadSchemas) as GardenMessageType[];
/** Types the server sends (every type except presenceMove). */
export type ServerMessageType = Exclude<GardenMessageType, 'presenceMove' | 'presenceSpeak'>;
export const SERVER_MESSAGE_TYPES = GARDEN_MESSAGE_TYPES.filter(
  (t): t is ServerMessageType => t !== 'presenceMove' && t !== 'presenceSpeak',
);

export const envelopeSchema = z.object({
  type: z.string().min(1),
  /** Server-assigned sequence. Receivers drop a guest's older (smaller seq) moves. */
  seq: z.number().int().min(0),
  sentAt: z.iso.datetime(),
  payload: z.record(z.string(), z.unknown()),
});
export type Envelope = z.infer<typeof envelopeSchema>;

export interface TypedEnvelope<T extends GardenMessageType> {
  readonly type: T;
  readonly seq: number;
  readonly sentAt: string;
  readonly payload: GardenPayload<T>;
}

function envelopeFor<T extends GardenMessageType>(type: T) {
  return z.object({
    type: z.literal(type),
    seq: z.number().int().min(0),
    sentAt: z.iso.datetime(),
    payload: payloadSchemas[type],
  });
}

/** Any server-to-browser message of the channel, validated by type. */
export const serverMessageSchema = z.discriminatedUnion('type', [
  envelopeFor('presenceJoined'),
  envelopeFor('presenceMoved'),
  envelopeFor('presenceAvatarChanged'),
  envelopeFor('presenceBubble'),
  envelopeFor('presenceLeft'),
  envelopeFor('flowerPlanted'),
  envelopeFor('messageUpdated'),
  envelopeFor('messageHidden'),
  envelopeFor('messageShown'),
  envelopeFor('weddingFinale'),
  envelopeFor('gardenStateChanged'),
  envelopeFor('sessionClosed'),
]);
export type ServerMessage = z.infer<typeof serverMessageSchema>;

/**
 * Browser-to-server move. The server assigns seq and time, so the browser
 * sends only the type and the position.
 */
export const clientMoveMessageSchema = z.object({
  type: z.literal('presenceMove'),
  payload: positionSchema,
});
export type ClientMoveMessage = z.infer<typeof clientMoveMessageSchema>;
export const clientSpeakMessageSchema = z.object({
  type: z.literal('presenceSpeak'),
  payload: payloadSchemas.presenceSpeak,
});

/**
 * Builds a server message. The payload is validated and unknown fields are
 * stripped, so for example a messageHidden can never carry the hidden text.
 */
export function buildServerMessage<T extends ServerMessageType>(
  type: T,
  payload: unknown,
  seq: number,
  sentAt: string,
): Result<TypedEnvelope<T>> {
  const parsed = payloadSchemas[type].safeParse(payload);
  if (!parsed.success) return err('INVALID_MESSAGE', `invalid ${type} payload`);
  return ok({ type, seq, sentAt, payload: parsed.data as GardenPayload<T> });
}

// ---------------------------------------------------------------------------
// Channel access (shared-schema: garden-channel-access)
// ---------------------------------------------------------------------------

export const CHANNEL_ROLES = ['guest', 'venue'] as const;
export type ChannelRole = (typeof CHANNEL_ROLES)[number];

export interface ChannelGrant {
  readonly role: ChannelRole;
  readonly guestId: GuestId | null;
}

export interface ChannelAuthorizer {
  readonly role: ChannelRole;
  authorize(request: HttpRequest): Promise<Result<ChannelGrant>>;
}

/** What each role may send: guests send presenceMove only; venue screens send nothing. */
export const ROLE_CAN_SEND: Readonly<Record<ChannelRole, readonly GardenMessageType[]>> = {
  guest: ['presenceMove', 'presenceSpeak'],
  venue: [],
};

/**
 * Server messages another Unit may publish through C3. Presence messages and
 * sessionClosed stay with U1, which owns presence and the connections.
 */
export const PUBLISHABLE_MESSAGE_TYPES = [
  'flowerPlanted',
  'messageUpdated',
  'messageHidden',
  'messageShown',
  'weddingFinale',
  'gardenStateChanged',
] as const satisfies readonly ServerMessageType[];
export type PublishableMessageType = (typeof PUBLISHABLE_MESSAGE_TYPES)[number];

export function isPublishableMessageType(type: unknown): type is PublishableMessageType {
  return (PUBLISHABLE_MESSAGE_TYPES as readonly unknown[]).includes(type);
}

export interface GardenChannelApi {
  /** Errors: DUPLICATE_ROLE. Authorizers run in registration order; the first pass wins. */
  registerChannelAuthorizer(authorizer: ChannelAuthorizer): Result<void>;
  /** Sends sessionClosed(reason) to every connection of the guest and closes them. */
  disconnectGuest(guestId: GuestId, reason: 'CREDENTIAL_REVOKED'): Result<{ closed: number }>;
  /**
   * Sends one server message to every active connection of the garden channel
   * (guests and venue screens). The payload is checked against payloadSchemas and
   * unknown fields are stripped. `sent` is the number of connections written to.
   * Errors: NOT_PUBLISHABLE (presence types, sessionClosed, anything else),
   * INVALID_MESSAGE (payload does not match the type). Never throws.
   */
  publish<T extends PublishableMessageType>(
    type: T,
    payload: GardenPayload<T>,
  ): Result<{ sent: number }>;
}
