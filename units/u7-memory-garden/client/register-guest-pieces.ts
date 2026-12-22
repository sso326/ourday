/**
 * The one function apps/web calls to put U7 into the guest app (C4 slots only). It
 * registers:
 * - the garden layer `memory`: the banner in Memory Garden, and the full bloom and the path
 *   petals when their pictures are approved for memory (BR3.1 to BR3.3);
 * - the dock button `whole-view` "전체 보기" / "내 자리로", Memory Garden only (BR2.2).
 * It also starts the retention reload (BR4.6) once the garden state is known. U7 adds no
 * write button: planting, messages and photo uploads are closed by U4 and U5 (BR2.3).
 * A duplicate id stops at the first refusal, so the first set stays whole.
 */
import { ok, type Result } from '@contracts/common';
import type { GardenState } from '@contracts/garden-state';
import type { GuestAppSlots } from '@contracts/guest-app-slots';
import type { MemoryArtSlots } from '../domain/memory-view';
import { MEMORY_ART } from './memory-art-slots';
import { createMemoryLayer, memoryLayerRegistration, type MemoryLayer } from './memory-layer';
import { createMemoryOverlay } from './MemoryOverlay';
import { browserReloadDeps, createRetentionReload, type ReloadDeps } from './retention-reload';
import { createWholeViewButton, type WholeViewButton } from './whole-view-button';
import './memory.css';

export interface RegisterU7GuestPiecesOptions {
  /** The picture table; tests pass a filled one. Default MEMORY_ART. */
  readonly art?: MemoryArtSlots;
  /** The retention reload's browser pieces; false turns it off (tests). */
  readonly reload?: ReloadDeps | false;
}

export interface U7GuestPieces {
  readonly layer: MemoryLayer;
  readonly wholeView: WholeViewButton;
}

export function registerU7GuestPieces(
  slots: GuestAppSlots,
  options: RegisterU7GuestPiecesOptions = {},
): Result<U7GuestPieces> {
  const art = options.art ?? MEMORY_ART;
  const assetUrl = (id: string, file?: string) => slots.assetUrl(id, file);
  const layer = createMemoryLayer(art, assetUrl);
  const reloadDeps = options.reload === undefined ? browserReloadDeps() : options.reload;
  const reload = reloadDeps === false ? null : createRetentionReload(reloadDeps);
  const watch = (state: GardenState) => {
    void reload?.start(state.weddingInfo.retentionUntil);
  };
  const Overlay = createMemoryOverlay(layer, art, assetUrl, watch);
  const wholeView = createWholeViewButton(slots, layer);

  const steps: Array<() => Result<void>> = [
    () => slots.registerGardenLayer(memoryLayerRegistration(layer, Overlay)),
    () => wholeView.register(),
  ];
  for (const step of steps) {
    const registered = step();
    if (!registered.ok) return { ok: false, error: registered.error };
  }
  return ok({ layer, wholeView });
}
