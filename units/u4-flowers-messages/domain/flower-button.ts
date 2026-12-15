/**
 * The action-dock flower button (BR7.1, BR2.5). Pure: the screen passes what it
 * knows and shows what comes back.
 *
 * - No button when INT-001 is not approved or the garden is Memory Garden.
 * - A guest with a flower: "내 꽃 보기" (always pressable: it only opens the card).
 * - A guest without a flower: "꽃 심기"; when all spots are taken, "정원이 꽃으로
 *   가득 찼어요" and not pressable; while the realtime connection is down, not
 *   pressable with the note "연결되면 심을 수 있어요".
 */
import type { Mode } from '@contracts/common';

export const FLOWER_BUTTON_LABELS = {
  plant: '꽃 심기',
  mine: '내 꽃 보기',
  full: '정원이 꽃으로 가득 찼어요',
} as const;

export const DISCONNECTED_NOTE = '연결되면 심을 수 있어요';

export interface FlowerButtonInput {
  readonly flowerApproved: boolean;
  readonly mode: Mode;
  readonly hasFlower: boolean;
  /** Every spot has a flower. */
  readonly full: boolean;
  readonly connected: boolean;
}

export type FlowerButtonState =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'plant' | 'mine' | 'full';
      readonly label: string;
      readonly disabled: boolean;
      readonly note: string | null;
    };

export function flowerButtonState(input: FlowerButtonInput): FlowerButtonState {
  if (!input.flowerApproved || input.mode === 'memory') return { kind: 'none' };
  if (input.hasFlower) {
    return { kind: 'mine', label: FLOWER_BUTTON_LABELS.mine, disabled: false, note: null };
  }
  if (input.full) {
    return { kind: 'full', label: FLOWER_BUTTON_LABELS.full, disabled: true, note: null };
  }
  if (!input.connected) {
    return {
      kind: 'plant',
      label: FLOWER_BUTTON_LABELS.plant,
      disabled: true,
      note: DISCONNECTED_NOTE,
    };
  }
  return { kind: 'plant', label: FLOWER_BUTTON_LABELS.plant, disabled: false, note: null };
}
