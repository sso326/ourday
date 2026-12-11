/**
 * Server-side avatar checks BR3.1-BR3.3. Guest input is untrusted.
 * - locked catalog (no approved preset) -> AVATARS_UNAVAILABLE
 * - preset not approved, slot missing or not text -> INVALID_AVATAR
 * - slot value not approved -> replaced by the preset value and reported in adjustedSlots
 * - unknown slots are dropped
 */
import { z } from 'zod';
import { err, ok, type Result } from '@contracts/common';
import { AVATAR_SLOTS, type AvatarConfig, type AvatarSlot } from '@contracts/guest-identity';
import type { AvatarAvailability } from './avatar-catalog';

const inputSchema = z.object({
  presetId: z.string().max(64),
  parts: z.object(
    Object.fromEntries(AVATAR_SLOTS.map((s) => [s, z.string().max(64)])) as Record<
      AvatarSlot,
      z.ZodString
    >,
  ),
});

export interface ValidatedAvatar {
  readonly avatar: AvatarConfig;
  readonly adjustedSlots: AvatarSlot[];
}

export function validateAvatar(
  input: unknown,
  availability: AvatarAvailability,
): Result<ValidatedAvatar> {
  if (availability.locked)
    return err('AVATARS_UNAVAILABLE', 'no approved guest avatar in the catalog');
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success)
    return err('INVALID_AVATAR', 'avatar config is missing a slot or has a bad shape');
  const preset = availability.presets.find((p) => p.id === parsed.data.presetId);
  if (!preset) return err('INVALID_AVATAR', 'preset is not an approved preset');

  const adjustedSlots: AvatarSlot[] = [];
  const parts = {} as Record<AvatarSlot, string>;
  for (const slot of AVATAR_SLOTS) {
    const value = parsed.data.parts[slot];
    if (availability.options[slot].some((o) => o.id === value)) {
      parts[slot] = value;
    } else {
      parts[slot] = preset.parts[slot];
      adjustedSlots.push(slot);
    }
  }
  return ok({ avatar: { presetId: preset.id, parts }, adjustedSlots });
}
