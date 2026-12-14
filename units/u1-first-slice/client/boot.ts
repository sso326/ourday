/**
 * Reads the boot data the server put in the page (`<script id="ourday-boot">`).
 * Validated like any other input; a broken page falls back to the locked entry.
 */
import { z } from 'zod';
import { gardenStateSchema } from '@contracts/garden-state';
import { guestProfileSchema, type GuestProfile } from '@contracts/guest-identity';
import type { GardenState } from '@contracts/garden-state';
import { avatarAvailabilitySchema, type AvatarAvailability } from '../domain/avatar-catalog';
import { AVATAR_SLOTS } from '../domain/avatar-options';

export const BOOT_ELEMENT_ID = 'ourday-boot';

const bootSchema = z.object({
  guest: guestProfileSchema.nullable(),
  gardenState: gardenStateSchema.nullable(),
  avatars: avatarAvailabilitySchema,
  assets: z.array(z.object({ id: z.string(), path: z.string() })),
});

export interface BootAsset {
  readonly id: string;
  readonly path: string;
}

export interface Boot {
  readonly guest: GuestProfile | null;
  readonly gardenState: GardenState | null;
  readonly avatars: AvatarAvailability;
  readonly assets: readonly BootAsset[];
}

export const LOCKED_BOOT: Boot = {
  guest: null,
  gardenState: null,
  avatars: {
    locked: true,
    presets: [],
    options: Object.fromEntries(
      AVATAR_SLOTS.map((s) => [s, []]),
    ) as unknown as AvatarAvailability['options'],
    approvedAssetIds: [],
  },
  assets: [],
};

export function parseBoot(json: unknown): Boot | null {
  const parsed = bootSchema.safeParse(json);
  return parsed.success ? (parsed.data as Boot) : null;
}

export function readBootFromDocument(doc: Document): Boot {
  const text = doc.getElementById(BOOT_ELEMENT_ID)?.textContent;
  if (!text) return LOCKED_BOOT;
  try {
    return parseBoot(JSON.parse(text)) ?? LOCKED_BOOT;
  } catch {
    return LOCKED_BOOT;
  }
}

/** URL of an approved asset, or undefined when the catalog did not approve it (FR13.1). */
export function assetUrl(boot: Boot, id: string): string | undefined {
  const asset = boot.assets.find((a) => a.id === id);
  return asset ? `/${asset.path}` : undefined;
}

/**
 * C4 assetUrl: like assetUrl, but a folder entry (path ending in /) needs one plain
 * file name, and a single-file entry takes none. Anything else is undefined.
 */
export function approvedAssetUrl(
  assets: readonly BootAsset[],
  id: string,
  file?: string,
): string | undefined {
  const asset = assets.find((a) => a.id === id);
  if (!asset) return undefined;
  const isFolder = asset.path.endsWith('/');
  if (file === undefined) return isFolder ? undefined : `/${asset.path}`;
  const plainName = file !== '.' && file !== '..' && /^[^/\\\0]+$/.test(file);
  return isFolder && plainName ? `/${asset.path}${file}` : undefined;
}
