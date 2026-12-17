/**
 * The two ways U1 shows the garden (U6 functional design [Q5] A, "공유 계약과 다른 폴더에
 * 필요한 변경" 1, U6 BR3.3):
 * - guest: the guest's own avatar, a camera that follows it at zoom 2, taps walk;
 * - venue: the wedding hall's big screen. No own avatar, a fixed camera that shows all
 *   36 x 18 tiles at the largest whole-number zoom, taps do nothing. Other guests are drawn.
 * garden-scene.ts follows these decisions. No engine and no browser API here.
 */
import { WORLD_HEIGHT, WORLD_WIDTH, type Position } from '@contracts/garden-realtime';

export const GARDEN_VARIANTS = ['guest', 'venue'] as const;
export type GardenVariant = (typeof GARDEN_VARIANTS)[number];

/** The guest app's fixed pixel zoom (unchanged since U1). */
export const GUEST_ZOOM = 2;

export interface VariantBehaviour {
  /** The guest's own avatar is drawn and walks. */
  readonly drawsSelf: boolean;
  /** A tap on the garden walks the own avatar (after C4 layers saw it). */
  readonly walksOnTap: boolean;
  readonly drawsOtherGuests: boolean;
}

export const VARIANT_BEHAVIOUR: Readonly<Record<GardenVariant, VariantBehaviour>> = {
  guest: { drawsSelf: true, walksOnTap: true, drawsOtherGuests: true },
  venue: { drawsSelf: false, walksOnTap: false, drawsOtherGuests: true },
};

/**
 * Largest whole-number zoom at which the whole 1152 x 576 garden fits the screen; never
 * below 1 (a screen smaller than the garden shows it at 1x, cropped at the edges).
 */
export function fitWholeGardenZoom(width: number, height: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(height)) return 1;
  const zoom = Math.floor(Math.min(width / WORLD_WIDTH, height / WORLD_HEIGHT));
  return Math.max(1, zoom);
}

export interface CameraPlan {
  readonly zoom: number;
  /** The camera follows the own avatar. */
  readonly followSelf: boolean;
  /** Fixed point the camera centres on, or null when it follows the avatar. */
  readonly centre: Position | null;
}

/** Camera for a variant on a screen of this size. */
export function cameraFor(
  variant: GardenVariant,
  screen: { readonly width: number; readonly height: number },
): CameraPlan {
  if (variant === 'venue') {
    return {
      zoom: fitWholeGardenZoom(screen.width, screen.height),
      followSelf: false,
      centre: { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 },
    };
  }
  return { zoom: GUEST_ZOOM, followSelf: true, centre: null };
}
