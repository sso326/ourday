/**
 * The two ways U1 shows the garden (U6 functional design [Q5] A, "공유 계약과 다른 폴더에
 * 필요한 변경" 1, U6 BR3.3):
 * - guest: the guest's own avatar, a camera that follows it at zoom 2, taps walk;
 * - venue: the wedding hall's big screen. No own avatar, a fixed camera that shows all
 *   36 x 18 tiles at the largest whole-number zoom, taps do nothing. Other guests are drawn.
 * garden-scene.ts follows these decisions. No engine and no browser API here.
 *
 * The guest variant can also show the whole garden for a while (C4 showWholeGarden, U7
 * BR2.2): GuestCamera below holds those camera rules and drives the Phaser camera through a
 * small CameraDriver, so they are checked without the engine.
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

/**
 * Zoom at which the whole 1152 x 576 garden fits the screen in the guest app's whole-garden
 * view (U7 BR2.2): the exact fraction, so on a phone it is below 1 (pixel art looks a little
 * soft there, accepted for this view only). 1 for a size that is 0, negative or not a number.
 */
export function wholeGardenFitZoom(width: number, height: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return 1;
  return Math.min(width / WORLD_WIDTH, height / WORLD_HEIGHT);
}

/** The middle of the garden, where the venue camera and the whole-garden view centre. */
export const GARDEN_CENTRE: Position = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };

export interface ScreenSize {
  readonly width: number;
  readonly height: number;
}

export interface CameraPlan {
  readonly zoom: number;
  /** The camera follows the own avatar. */
  readonly followSelf: boolean;
  /** Fixed point the camera centres on, or null when it follows the avatar. */
  readonly centre: Position | null;
}

/** Camera for a variant on a screen of this size. */
export function cameraFor(variant: GardenVariant, screen: ScreenSize): CameraPlan {
  if (variant === 'venue') {
    return {
      zoom: fitWholeGardenZoom(screen.width, screen.height),
      followSelf: false,
      centre: GARDEN_CENTRE,
    };
  }
  return { zoom: GUEST_ZOOM, followSelf: true, centre: null };
}

/** What GuestCamera moves: the Phaser camera in garden-scene.ts, a recorder in tests. */
export interface CameraDriver {
  /** Follow the own avatar at this zoom, inside the garden bounds. */
  followSelf(zoom: number): void;
  /** Stop following and hold this point in the middle of the screen at this zoom. */
  holdOn(centre: Position, zoom: number): void;
  /** Stop following and move to this point (a short pan, or a jump when motion is reduced). */
  moveTo(point: Position): void;
  /** The screen size now, in px. */
  screen(): ScreenSize;
}

/**
 * The guest variant's camera rules (U1, and C4 showWholeGarden for U7 BR2.2):
 * - it follows the own avatar at zoom 2;
 * - focus moves it to a point; the next step of the avatar brings the following back;
 * - the whole-garden view holds the middle of the garden at the fitted zoom, fits again when
 *   the screen changes size, and ignores focus and walking until it is turned off.
 */
export class GuestCamera {
  private following = false;
  private whole = false;
  private currentZoom = GUEST_ZOOM;

  constructor(private readonly driver: CameraDriver) {}

  /** Starts following the own avatar at zoom 2. */
  start(): void {
    this.follow();
  }

  zoom(): number {
    return this.currentZoom;
  }

  isWholeGarden(): boolean {
    return this.whole;
  }

  showWholeGarden(on: boolean): void {
    if (on === this.whole) return;
    this.whole = on;
    if (on) this.holdWholeGarden();
    else this.follow();
  }

  /** The screen changed size: fit the whole garden again when it is shown. */
  resized(): void {
    if (this.whole) this.holdWholeGarden();
  }

  /** Move to a point (C4 focusTile). Nothing while the whole garden is shown. */
  focus(point: Position): void {
    if (this.whole) return;
    this.following = false;
    this.driver.moveTo(point);
  }

  /** The own avatar takes a step: follow it again unless the whole garden is shown. */
  selfWalking(): void {
    if (this.whole || this.following) return;
    this.follow();
  }

  private follow(): void {
    this.following = true;
    this.currentZoom = GUEST_ZOOM;
    this.driver.followSelf(GUEST_ZOOM);
  }

  private holdWholeGarden(): void {
    const { width, height } = this.driver.screen();
    this.following = false;
    this.currentZoom = wholeGardenFitZoom(width, height);
    this.driver.holdOn(GARDEN_CENTRE, this.currentZoom);
  }
}
