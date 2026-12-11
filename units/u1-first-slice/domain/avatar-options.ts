/**
 * Avatar presets and slot options (garden-avatar.md §2, approved 2026-12-09).
 * This is data, not pictures: each option lists the catalog IDs it needs.
 * The CHR IDs and file paths are the Batch 02 proposal (garden-avatar.md §6);
 * when the real catalog entries land, only this file and client/avatar/compose.ts change.
 */
import { AVATAR_SLOTS, type AvatarSlot } from '@contracts/guest-identity';

export { AVATAR_SLOTS, type AvatarSlot };

/** Needed by every avatar: body (CHR-001), face (CHR-003), idle and walk frames (CHR-005). */
export const AVATAR_BASE_ASSET_IDS = ['CHR-001', 'CHR-003', 'CHR-005'] as const;

export interface AvatarOption {
  readonly id: string;
  readonly slot: AvatarSlot;
  readonly labelKo: string;
  readonly assetIds: readonly string[];
}

export interface AvatarPreset {
  readonly id: string;
  readonly labelKo: string;
  readonly parts: Readonly<Record<AvatarSlot, string>>;
}

const option = (
  slot: AvatarSlot,
  id: string,
  labelKo: string,
  assetIds: readonly string[],
): AvatarOption => ({
  id,
  slot,
  labelKo,
  assetIds,
});

export const AVATAR_OPTIONS: readonly AvatarOption[] = [
  option('skinTone', 'skin-1', '피부색 1', ['CHR-001']),
  option('skinTone', 'skin-2', '피부색 2', ['CHR-001']),
  option('skinTone', 'skin-3', '피부색 3', ['CHR-001']),
  option('skinTone', 'skin-4', '피부색 4', ['CHR-001']),
  option('hairStyle', 'hair-short', '짧은 커트', ['CHR-002']),
  option('hairStyle', 'hair-wave-bob', '웨이브 단발', ['CHR-002']),
  option('hairStyle', 'hair-long', '긴 생머리', ['CHR-002']),
  option('hairStyle', 'hair-bun', '올림머리', ['CHR-002']),
  option('hairColor', 'hair-black', '검정', ['CHR-002']),
  option('hairColor', 'hair-dark-brown', '짙은 갈색', ['CHR-002']),
  option('hairColor', 'hair-light-brown', '밝은 갈색', ['CHR-002']),
  option('hairColor', 'hair-silver', '은발', ['CHR-002']),
  option('outfit', 'outfit-suit', '재킷 정장', ['CHR-004']),
  option('outfit', 'outfit-dress', '원피스', ['CHR-004']),
  option('outfit', 'outfit-knit', '니트와 슬랙스', ['CHR-004']),
  // O-2: kept or swapped for blouse and long skirt at the Batch 02 review.
  option('outfit', 'outfit-hanbok', '한복', ['CHR-004']),
  option('outfitColor', 'outfit-forest', '포레스트', ['CHR-004']),
  option('outfitColor', 'outfit-rose', '로즈', ['CHR-004']),
  option('outfitColor', 'outfit-butter', '버터', ['CHR-004']),
  option('outfitColor', 'outfit-charcoal', '차콜', ['CHR-004']),
  option('accessory', 'acc-glasses', '동그란 안경', ['CHR-006']),
  option('accessory', 'acc-scarf', '목도리', ['CHR-006']),
  option('accessory', 'acc-corsage', '꽃 코르사주', ['CHR-006']),
  option('accessory', 'none', '없음', []),
];

/** Four presets, one skin tone each, no gendered names (garden-avatar.md §2). */
export const AVATAR_PRESETS: readonly AvatarPreset[] = [
  {
    id: 'preset-1',
    labelKo: '짧은 커트 · 재킷 정장',
    parts: {
      skinTone: 'skin-1',
      hairStyle: 'hair-short',
      hairColor: 'hair-dark-brown',
      outfit: 'outfit-suit',
      outfitColor: 'outfit-forest',
      accessory: 'none',
    },
  },
  {
    id: 'preset-2',
    labelKo: '웨이브 단발 · 원피스',
    parts: {
      skinTone: 'skin-2',
      hairStyle: 'hair-wave-bob',
      hairColor: 'hair-black',
      outfit: 'outfit-dress',
      outfitColor: 'outfit-rose',
      accessory: 'acc-corsage',
    },
  },
  {
    id: 'preset-3',
    labelKo: '긴 생머리 · 니트와 슬랙스',
    parts: {
      skinTone: 'skin-3',
      hairStyle: 'hair-long',
      hairColor: 'hair-light-brown',
      outfit: 'outfit-knit',
      outfitColor: 'outfit-butter',
      accessory: 'acc-scarf',
    },
  },
  {
    id: 'preset-4',
    labelKo: '짧은 커트 · 은발 · 차콜 정장',
    parts: {
      skinTone: 'skin-4',
      hairStyle: 'hair-short',
      hairColor: 'hair-silver',
      outfit: 'outfit-suit',
      outfitColor: 'outfit-charcoal',
      accessory: 'acc-glasses',
    },
  },
];

export function findOption(id: string): AvatarOption | undefined {
  return AVATAR_OPTIONS.find((o) => o.id === id);
}

export function optionLabel(id: string): string {
  return findOption(id)?.labelKo ?? id;
}

/** Layer names in stacking order, bottom to top (garden-avatar.md §6). */
export const AVATAR_LAYER_ORDER = [
  'backHair',
  'body',
  'face',
  'outfit',
  'neckAccessory',
  'faceAccessory',
  'frontHair',
] as const;
export type AvatarLayerName = (typeof AVATAR_LAYER_ORDER)[number];

export interface AvatarLayerRef {
  readonly layer: AvatarLayerName;
  /** Catalog ID that must be approved before the layer is drawn. */
  readonly assetId: string;
  /** Proposed sheet path (192 x 144 per layer, 32 x 48 frames). */
  readonly path: string;
}

const CHARACTERS = 'assets/pixel/characters';

/** The layer sheets an avatar needs, in stacking order. */
export function avatarLayers(parts: Readonly<Record<AvatarSlot, string>>): AvatarLayerRef[] {
  const style = parts.hairStyle.replace(/^hair-/, '');
  const hairColor = parts.hairColor.replace(/^hair-/, '');
  const outfit = parts.outfit.replace(/^outfit-/, '');
  const outfitColor = parts.outfitColor.replace(/^outfit-/, '');
  const layers: AvatarLayerRef[] = [
    {
      layer: 'backHair',
      assetId: 'CHR-002',
      path: `${CHARACTERS}/hair/${style}-${hairColor}-back.png`,
    },
    { layer: 'body', assetId: 'CHR-001', path: `${CHARACTERS}/base/body-${parts.skinTone}.png` },
    { layer: 'face', assetId: 'CHR-003', path: `${CHARACTERS}/faces/face-01.png` },
    {
      layer: 'outfit',
      assetId: 'CHR-004',
      path: `${CHARACTERS}/outfits/${outfit}-${outfitColor}.png`,
    },
  ];
  if (parts.accessory === 'acc-scarf' || parts.accessory === 'acc-corsage') {
    layers.push({
      layer: 'neckAccessory',
      assetId: 'CHR-006',
      path: `${CHARACTERS}/accessories/${parts.accessory.replace(/^acc-/, '')}.png`,
    });
  }
  if (parts.accessory === 'acc-glasses') {
    layers.push({
      layer: 'faceAccessory',
      assetId: 'CHR-006',
      path: `${CHARACTERS}/accessories/glasses.png`,
    });
  }
  layers.push({
    layer: 'frontHair',
    assetId: 'CHR-002',
    path: `${CHARACTERS}/hair/${style}-${hairColor}-front.png`,
  });
  return layers;
}
