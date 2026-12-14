/**
 * What the React garden screen needs from the game view. The Phaser
 * implementation lives in garden-scene.ts and is loaded lazily, so screen tests
 * (jsdom) can pass a fake without loading the engine.
 */
import type { Tile } from '@contracts/garden-map';
import type { Position } from '@contracts/garden-realtime';
import type { GardenLayerHost, GardenTapResult } from '@contracts/guest-app-slots';
import type { GuestProfile } from '@contracts/guest-identity';
import type { BootAsset } from '../boot';
import type { RemoteGuest } from './remote-guests';

export interface GardenViewportOptions {
  readonly self: GuestProfile;
  readonly approvedAssetIds: readonly string[];
  readonly assets: readonly BootAsset[];
  /** Called by the walking avatar, already rate-limited (W3-2). */
  readonly onMove: (position: Position) => void;
  /** First tap on the garden (hides "눌러서 움직여요", BR7.3). */
  readonly onFirstTap: () => void;
}

/** A C4 layer host the view hands out; dispose() removes what it drew and stops it. */
export interface LayerHostHandle extends GardenLayerHost {
  dispose(): void;
}

export type TapInterceptor = (tile: Tile) => GardenTapResult;

/** Where C4 garden layers draw and get taps (U4 flowers). */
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
  /** Back to the arch (rejoin after OPENED_ELSEWHERE). */
  resetSelf(): void;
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
