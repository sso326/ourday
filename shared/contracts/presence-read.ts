/**
 * C10 presence read (owner U1). Read by U6 (venue screen) and by the guest
 * app catch-up. A guest with two connections counts once (FR4.6).
 */
import { z } from 'zod';
import type { Result } from './common';
import { positionSchema } from './garden-realtime';
import { avatarConfigSchema } from './guest-identity';

export const presenceSnapshotSchema = z.object({
  /** Guests in the garden now. */
  count: z.number().int().min(0),
  guests: z.array(
    z.object({
      guestId: z.string().min(1),
      nickname: z.string(),
      avatar: avatarConfigSchema,
      position: positionSchema,
    }),
  ),
});
export type PresenceSnapshot = z.infer<typeof presenceSnapshotSchema>;

export interface PresenceReader {
  getPresenceSnapshot(): Result<PresenceSnapshot>;
}
