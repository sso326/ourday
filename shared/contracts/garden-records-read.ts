/**
 * C8 visible flowers and messages (owner U4). Read by U6 (celebration frame, venue
 * screen) and U7 (Memory Garden); U4's own guest read returns the same list.
 *
 * Rules:
 * - A hidden message's text never leaves through this list: the flower is listed with
 *   `message: null` (FR7.2, FR9.5, U4 BR4.4). Checked by contract tests.
 * - Message `text` is 1 to 60 visible characters (grapheme clusters, line breaks
 *   included) after U4's clean-up (U4 BR3.1; agreed by both 2026-12-14, U4 functional
 *   design Q1, Q6). It is plain text: readers show it as text, never as HTML (BR3.5).
 * - countRecordsByGuest counts flowers and messages, hidden ones included (U4 BR5.2).
 *   It is registered as the C5 guestRecordCount column and only called inside a request
 *   that passed C6 requireAdmin.
 * - Functions never throw; unexpected failures are INTERNAL (retryable).
 *
 * Changing this folder needs a review by the other person (team.md Way of Working).
 */
import { z } from 'zod';
import { flowerStyleSchema } from './flower-style';
import type { GuestId, Result } from './common';

/** Flower spots in the garden (FR5.4, AC4.1.4, U4 BR1.1). */
export const FLOWER_SPOT_COUNT = 360;

export const visibleFlowerSchema = z.object({
  flowerId: z.string().min(1),
  /** "t{tileX}-{tileY}" (U4 BR1.1). */
  spotId: z.string().min(1),
  flowerStyle: flowerStyleSchema.optional(),
  tileX: z.number().int(),
  tileY: z.number().int(),
  nickname: z.string(),
  plantedAt: z.iso.datetime(),
  /** null when the flower has no message or the message is hidden. */
  message: z.object({ messageId: z.string().min(1), text: z.string() }).nullable(),
});
export type VisibleFlower = z.infer<typeof visibleFlowerSchema>;

export interface GardenRecordsReader {
  listVisibleFlowers(): Promise<Result<VisibleFlower[]>>;
  /** Flowers plus messages per guest; a guest with none counts 0. */
  countRecordsByGuest(
    guestIds: readonly GuestId[],
  ): Promise<Result<Readonly<Record<string, number>>>>;
  /** `spots` is FLOWER_SPOT_COUNT. */
  countFlowers(): Promise<Result<{ readonly planted: number; readonly spots: number }>>;
}
