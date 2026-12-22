/**
 * The dock button `whole-view` (rules.md BR2.2; frontend-components.md): shown in Memory
 * Garden only, before U4's flower button (40) and U5's photo button (50).
 * - Pressed: the garden host shows the whole garden (C4 showWholeGarden(true)) and the button
 *   reads "내 자리로". Pressed again: following the avatar again, "전체 보기".
 * - "내 꽃 보기" (U4 focusTile) still moves to the flower while the whole garden is on, and the
 *   whole garden comes back once the avatar walks (U1, contract/u7-flower-focus): the button
 *   keeps reading "내 자리로" all along.
 * - A host without showWholeGarden (written before it) changes nothing, and so does a press
 *   while the garden view is not there.
 * - When the garden view goes away, or the mode leaves Memory Garden, the button reads
 *   "전체 보기" again (U1 gives the following back on detach).
 */
import type { Result } from '@contracts/common';
import type { GardenState } from '@contracts/garden-state';
import type { GuestAppSlots } from '@contracts/guest-app-slots';
import { COPY } from './copy';
import type { MemoryLayer } from './memory-layer';

export const WHOLE_VIEW_BUTTON_ID = 'whole-view';
/** Before U4 (40) and U5 (50). */
export const WHOLE_VIEW_BUTTON_ORDER = 30;

export interface WholeViewButton {
  register(): Result<void>;
  /** Whether the whole garden is on now. */
  isOn(): boolean;
}

export function createWholeViewButton(slots: GuestAppSlots, layer: MemoryLayer): WholeViewButton {
  let on = false;

  function set(next: boolean) {
    on = next;
    slots.updateActionDockButton(WHOLE_VIEW_BUTTON_ID, {
      label: next ? COPY.guest.backToMe : COPY.guest.wholeView,
    });
  }

  function press() {
    const host = layer.host();
    if (host === null || host.showWholeGarden === undefined) return;
    const next = !on;
    host.showWholeGarden(next);
    set(next);
  }

  layer.onDetach(() => {
    if (on) set(false);
  });
  layer.subscribe(() => {
    // Leaving Memory Garden: give the following back and the first name.
    if (on && !layer.view().banner) {
      layer.host()?.showWholeGarden?.(false);
      set(false);
    }
  });

  return {
    register: () =>
      slots.registerActionDockButton({
        id: WHOLE_VIEW_BUTTON_ID,
        order: WHOLE_VIEW_BUTTON_ORDER,
        label: COPY.guest.wholeView,
        // No sheet of its own: onPress does the work (C4 calls onPress instead of opening).
        opensSheet: WHOLE_VIEW_BUTTON_ID,
        onPress: press,
        visibleWhen: (state: GardenState) => state.mode === 'memory',
      }),
    isOn: () => on,
  };
}
