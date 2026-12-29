/**
 * What the React garden screen needs from the game view. The Phaser
 * implementation lives in garden-scene.ts and is loaded lazily, so screen tests
 * (jsdom) can pass a fake without loading the engine.
 *
 * The view comes in two variants (view-variant.ts): the guest app's, and the venue
 * screen's (U6 BR3.3) with no own avatar, a fixed whole-garden camera and no walking.
 */
import type { Tile } from '@contracts/garden-map';
import type { GardenRoom } from '@contracts/garden-rooms';
import type { Position } from '@contracts/garden-realtime';
import type { GardenTapResult } from '@contracts/guest-app-slots';
import type { AvatarConfig, GuestProfile } from '@contracts/guest-identity';
import type { BootAsset } from '../boot';
import type { LayerHostHandle } from './layer-host';
import type { RemoteGuest } from './remote-guests';
import type { GardenMood } from './garden-atmosphere';
import type { GardenVariant } from './view-variant';

export type { LayerHostHandle } from './layer-host';
export {
  cameraFor,
  fitWholeGardenZoom,
  GARDEN_VARIANTS,
  GUEST_ZOOM,
  VARIANT_BEHAVIOUR,
  type GardenVariant,
} from './view-variant';

/** Own nameplate position in CSS pixels, not backing-store device pixels. */
export interface AvatarAnchor {
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

export interface GardenViewportOptions {
  /** 'guest' when left out. */
  readonly variant?: GardenVariant;
  readonly room?: GardenRoom;
  readonly initialPosition?: Position;
  readonly onPortal?: () => void;
  /** The own avatar; null on the venue screen, which has none. */
  readonly self: GuestProfile | null;
  readonly approvedAssetIds: readonly string[];
  readonly assets: readonly BootAsset[];
  /** Called by the walking avatar, already rate-limited (W3-2). Never called without one. */
  readonly onMove: (position: Position) => void;
  /** First tap on the garden (hides "눌러서 움직여요", BR7.3). Not called on the venue screen. */
  readonly onFirstTap: () => void;
  readonly onManualWalk?: () => void;
  readonly onAvatarAnchor?: (anchor: AvatarAnchor | null) => void;
  /** Open the approved guest gallery from the in-world display. */
  readonly onGallery?: () => void;
  readonly onLetters?: () => void;
  readonly onFountain?: () => void;
  readonly onWish?: () => void;
  readonly onPhotoZone?: () => void;
  readonly mood?: GardenMood;
  readonly ambientEnabled?: boolean;
}

export type TapInterceptor = (tile: Tile) => GardenTapResult;

/** Where C4 garden layers draw and get taps (U4 flowers, U6 Festival). */
export interface GardenLayerSurface {
  createHost(layerId: string): LayerHostHandle;
  /** Taps are offered here before the avatar walks; null removes it. */
  setTapInterceptor(intercept: TapInterceptor | null): void;
}

export interface GardenViewport {
  showGuests(guests: readonly RemoteGuest[]): void;
  addGuest(guest: RemoteGuest): void;
  moveGuest(guestId: string, position: Position): void;
  removeGuest(guestId: string): void;
  showBubble?(guestId: string, text: string): void;
  updateAvatar?(guestId: string, avatar: AvatarConfig): void;
  /** Back to the arch (rejoin after OPENED_ELSEWHERE). Does nothing without an own avatar. */
  resetSelf(): void;
  walkTo?(position: Position): void;
  stopWalk?(): void;
  wish?(): void;
  setMood?(mood: GardenMood, enabled: boolean): void;
  destroy(): void;
  /**
   * C4 garden layers. The Phaser view always has it; a test fake may leave it out,
   * and then registered layers are simply not drawn.
   */
  readonly layers?: GardenLayerSurface;
}

export type GardenViewportFactory = (
  container: HTMLElement,
  options: GardenViewportOptions,
) => Promise<GardenViewport>;

export const loadPhaserViewport: GardenViewportFactory = async (container, options) => {
  const scene = await import('./garden-scene');
  return scene.createGardenViewport(container, options);
};
