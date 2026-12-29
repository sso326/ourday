/**
 * The garden layer `memory` (C4; rules.md BR3.1 to BR3.3; frontend-components.md MemoryLayer):
 * - in Memory Garden it draws the full plum bloom on the trunk, the bride and groom beside it
 *   and the petals on the path, each only when its picture slot is filled and C4 assetUrl answers for it (approved);
 * - outside Memory Garden it draws nothing and removes what it drew (a test may bring the
 *   normal mode back);
 * - it never uses a tap (handled false, the avatar walks);
 * - it keeps the host, so the 전체 보기 button can call showWholeGarden on it.
 * Everything stays still: there is nothing to slow down for reduced motion.
 */
import type { GardenState } from '@contracts/garden-state';
import type {
  GardenLayerHost,
  GardenLayerRegistration,
  GardenOverlayProps,
  GuestAppSlots,
} from '@contracts/guest-app-slots';
import type { ComponentType } from 'react';
import type { Tile } from '@contracts/garden-map';
import {
  BRIDE_TILE,
  GROOM_TILE,
  memoryView,
  NOTHING,
  PLUM_TRUNK_TILE,
  type MemoryArtSlots,
  type MemoryView,
  type SpriteArt,
} from '../domain/memory-view';

export const LAYER_ID = 'memory';
export const BLOOM_KEY = 'bloom';
export const BRIDE_KEY = 'bride';
export const GROOM_KEY = 'groom';

export type AssetUrl = GuestAppSlots['assetUrl'];

export interface MemoryLayer {
  /** The registration, without its overlay (register-guest-pieces adds it). */
  readonly attach: GardenLayerRegistration['attach'];
  readonly detach: () => void;
  /** The overlay tells the layer the garden state it was given. */
  setGardenState(state: GardenState): void;
  /** What is drawn for the last state. */
  view(): MemoryView;
  /** The attached host, or null. */
  host(): GardenLayerHost | null;
  /** Called when the host goes away (the whole-view button resets). */
  onDetach(listener: () => void): void;
  subscribe(listener: () => void): () => void;
}

export function createMemoryLayer(art: MemoryArtSlots, assetUrl: AssetUrl): MemoryLayer {
  let host: GardenLayerHost | null = null;
  let state: GardenState | null = null;
  let current: MemoryView = NOTHING;
  let drawnKeys: string[] = [];
  const listeners = new Set<() => void>();
  const detachListeners: Array<() => void> = [];
  const approved = (asset: string, file?: string) => assetUrl(asset, file) !== undefined;

  function erase(target: GardenLayerHost) {
    for (const key of drawnKeys) target.remove(key);
    drawnKeys = [];
  }

  function drawLarge(target: GardenLayerHost, key: string, tile: Tile, sprite: SpriteArt | null) {
    if (sprite === null || !target.showLargeSprite) return;
    if (target.showLargeSprite(key, tile, sprite.asset, sprite.frame, sprite.size)) {
      drawnKeys.push(key);
    }
  }

  function draw() {
    if (host === null) return;
    erase(host);
    const view = current;
    drawLarge(host, BLOOM_KEY, PLUM_TRUNK_TILE, view.bloom);
    drawLarge(host, BRIDE_KEY, BRIDE_TILE, view.bride);
    drawLarge(host, GROOM_KEY, GROOM_TILE, view.groom);
    if (view.pathPetals !== null) {
      const { art: sheet, sprites } = view.pathPetals;
      for (const sprite of sprites) {
        if (host.showSprite(sprite.key, sprite.tile, sheet.asset, sprite.frame, sheet.file)) {
          drawnKeys.push(sprite.key);
        }
      }
    }
  }

  // The ceremony can finish while contributions remain open. Keep the full bloom
  // until the explicit (read-only) Memory Garden transition; do not change server mode.
  const artMode = (value: GardenState) =>
    value.mode === 'normal' && value.festivalEndedAt ? 'memory' : value.mode;
  function update(next: GardenState | null) {
    state = next;
    current = next === null ? NOTHING : memoryView(artMode(next), art, approved);
    draw();
    for (const listener of [...listeners]) listener();
  }

  return {
    attach(next) {
      host = next;
      draw();
      return () => ({ handled: false, walk: true });
    },
    detach() {
      host = null;
      drawnKeys = [];
      for (const listener of [...detachListeners]) listener();
    },
    setGardenState(next) {
      if (state !== null && artMode(next) === artMode(state)) {
        state = next;
        return;
      }
      update(next);
    },
    view: () => current,
    host: () => host,
    onDetach(listener) {
      detachListeners.push(listener);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The registration for C4, with the overlay. */
export function memoryLayerRegistration(
  layer: MemoryLayer,
  overlay: ComponentType<GardenOverlayProps>,
): GardenLayerRegistration {
  return { id: LAYER_ID, attach: layer.attach, detach: layer.detach, overlay };
}
