/**
 * The action-dock flower button (BR7.1, BR2.5, BR1.6). Pure: the screen passes what
 * it knows and shows what comes back.
 *
 * - No button when INT-001 is not approved.
 * - A guest with a flower: "내 꽃 보기" (always pressable: it only opens the card), also in
 *   Memory Garden, which is read only (U7 BR2.2, [Q2] A).
 * - In Memory Garden a guest without a flower, or whose list has not arrived yet, has no
 *   button: nothing can be planted any more.
 * - A guest without a flower: "꽃 심기";
 *   - while the flower list has not arrived yet (still loading, or the read failed,
 *     also when the flower feature is off, BR1.6), not pressable with the note
 *     "꽃을 불러오면 심을 수 있어요": a spot that looks empty may not be. This note
 *     comes before the disconnected one;
 *   - when all spots are taken, "정원이 꽃으로 가득 찼어요" and not pressable;
 *   - while the realtime connection is down, not pressable with the note
 *     "연결되면 심을 수 있어요".
 */
import type { Mode } from '@contracts/common';

export const FLOWER_BUTTON_LABELS = {
  plant: '꽃 심기',
  mine: '내 꽃 보기',
  full: '정원이 꽃으로 가득 찼어요',
} as const;

export const DISCONNECTED_NOTE = '연결되면 심을 수 있어요';
export const NOT_LOADED_NOTE = '꽃을 불러오면 심을 수 있어요';

export type FlowerLoadState = 'loading' | 'ready' | 'failed';

export interface FlowerButtonInput {
  readonly flowerApproved: boolean;
  readonly mode: Mode;
  readonly hasFlower: boolean;
  /** Every spot has a flower. */
  readonly full: boolean;
  readonly connected: boolean;
  /** Whether the flower list has arrived once ('ready'). Missing means 'ready'. */
  readonly loadState?: FlowerLoadState;
}

export type FlowerButtonState =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'plant' | 'mine' | 'full';
      readonly label: string;
      readonly disabled: boolean;
      readonly note: string | null;
    };

const blockedPlant = (note: string): FlowerButtonState => ({
  kind: 'plant',
  label: FLOWER_BUTTON_LABELS.plant,
  disabled: true,
  note,
});

export function flowerButtonState(input: FlowerButtonInput): FlowerButtonState {
  if (!input.flowerApproved) return { kind: 'none' };
  if (input.hasFlower) {
    return { kind: 'mine', label: FLOWER_BUTTON_LABELS.mine, disabled: false, note: null };
  }
  if (input.mode === 'memory') return { kind: 'none' };
  if ((input.loadState ?? 'ready') !== 'ready') return blockedPlant(NOT_LOADED_NOTE);
  if (input.full) {
    return { kind: 'full', label: FLOWER_BUTTON_LABELS.full, disabled: true, note: null };
  }
  if (!input.connected) return blockedPlant(DISCONNECTED_NOTE);
  return { kind: 'plant', label: FLOWER_BUTTON_LABELS.plant, disabled: false, note: null };
}
