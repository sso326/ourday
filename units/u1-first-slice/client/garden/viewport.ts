/**
 * What the React garden screen needs from the game view. The Phaser
 * implementation lives in garden-scene.ts and is loaded lazily, so screen tests
 * (jsdom) can pass a fake without loading the engine.
 */
import type { Position } from '@contracts/garden-realtime';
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

export interface GardenViewport {
  showGuests(guests: readonly RemoteGuest[]): void;
  addGuest(guest: RemoteGuest): void;
  moveGuest(guestId: string, position: Position): void;
  removeGuest(guestId: string): void;
  /** Back to the arch (rejoin after OPENED_ELSEWHERE). */
  resetSelf(): void;
  destroy(): void;
}

export type GardenViewportFactory = (
  container: HTMLElement,
  options: GardenViewportOptions,
) => Promise<GardenViewport>;

export const loadPhaserViewport: GardenViewportFactory = async (container, options) => {
  const scene = await import('./garden-scene');
  return scene.createGardenViewport(container, options);
};
