/**
 * Reads the asset catalog (already parsed JSON) and keeps only presets and parts
 * whose assets are all `status: approved` (FR13.1). No approved preset means the
 * entry is locked (BR3.3). Pure: the server reads the file and passes the JSON in.
 */
import { z } from 'zod';
import { err, ok, type Result } from '@contracts/common';
import { AVATAR_SLOTS, type AvatarSlot } from '@contracts/guest-identity';
import {
  AVATAR_BASE_ASSET_IDS,
  AVATAR_OPTIONS,
  AVATAR_PRESETS,
  type AvatarPreset,
} from './avatar-options';

export const assetCatalogSchema = z.object({
  assets: z.array(
    z.object({
      id: z.string().min(1),
      path: z.string().min(1),
      /** Multi-file entry: `path` is a folder ending in `/` and these are file names inside it. */
      files: z.array(z.string().min(1)).min(1).optional(),
      status: z.string().min(1),
    }),
  ),
});
export type AssetCatalog = z.infer<typeof assetCatalogSchema>;

export function parseAssetCatalog(json: unknown): Result<AssetCatalog> {
  const parsed = assetCatalogSchema.safeParse(json);
  if (!parsed.success)
    return err('INVALID_CATALOG', 'asset catalog does not match the expected shape');
  const ids = new Set<string>();
  for (const asset of parsed.data.assets) {
    if (ids.has(asset.id)) return err('INVALID_CATALOG', `duplicate asset id ${asset.id}`);
    ids.add(asset.id);
  }
  return ok(parsed.data);
}

export function approvedAssetIds(catalog: AssetCatalog): Set<string> {
  return new Set(catalog.assets.filter((a) => a.status === 'approved').map((a) => a.id));
}

export interface AvatarOptionView {
  readonly id: string;
  readonly labelKo: string;
}

export const avatarAvailabilitySchema = z.object({
  locked: z.boolean(),
  presets: z.array(
    z.object({
      id: z.string(),
      labelKo: z.string(),
      parts: z.object(
        Object.fromEntries(AVATAR_SLOTS.map((s) => [s, z.string()])) as Record<
          AvatarSlot,
          z.ZodString
        >,
      ),
    }),
  ),
  options: z.object(
    Object.fromEntries(
      AVATAR_SLOTS.map((s) => [s, z.array(z.object({ id: z.string(), labelKo: z.string() }))]),
    ) as Record<AvatarSlot, z.ZodArray<z.ZodObject<{ id: z.ZodString; labelKo: z.ZodString }>>>,
  ),
  /** Approved catalog IDs, so the guest app draws only approved layers. */
  approvedAssetIds: z.array(z.string()),
});

export interface AvatarAvailability {
  readonly locked: boolean;
  readonly presets: readonly AvatarPreset[];
  readonly options: Readonly<Record<AvatarSlot, readonly AvatarOptionView[]>>;
  readonly approvedAssetIds: readonly string[];
}

function emptyOptions(): Record<AvatarSlot, AvatarOptionView[]> {
  return Object.fromEntries(AVATAR_SLOTS.map((s) => [s, []])) as unknown as Record<
    AvatarSlot,
    AvatarOptionView[]
  >;
}

export function buildAvatarAvailability(catalog: AssetCatalog): AvatarAvailability {
  const approved = approvedAssetIds(catalog);
  const baseApproved = AVATAR_BASE_ASSET_IDS.every((id) => approved.has(id));
  const approvedOptionIds = new Set(
    AVATAR_OPTIONS.filter((o) => baseApproved && o.assetIds.every((id) => approved.has(id))).map(
      (o) => o.id,
    ),
  );
  const presets = AVATAR_PRESETS.filter((p) =>
    AVATAR_SLOTS.every((slot) => approvedOptionIds.has(p.parts[slot])),
  );
  const locked = presets.length === 0;
  const options = emptyOptions();
  if (!locked) {
    for (const o of AVATAR_OPTIONS) {
      if (approvedOptionIds.has(o.id)) options[o.slot].push({ id: o.id, labelKo: o.labelKo });
    }
  }
  return {
    locked,
    presets: locked ? [] : presets,
    options,
    approvedAssetIds: [...approved].sort(),
  };
}
