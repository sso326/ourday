/**
 * C4 contract change for U6 (functional design "공유 계약과 다른 폴더에 필요한 변경" 3):
 * a garden layer overlay receives `{ gardenState }` so the Festival layer knows the mode.
 * An overlay that takes no values (U4 flower layer) still fits. That the garden screen
 * hands the current state over, and draws again when the mode changes, is checked in the
 * browser test tests/client/c4-overlay-state.test.tsx.
 */
import type { ComponentType } from 'react';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { GardenState } from '@contracts/garden-state';
import type {
  GardenLayerRegistration,
  GardenOverlayProps,
  GardenTapHandler,
} from '@contracts/guest-app-slots';

const noTap: GardenTapHandler = () => ({ handled: false, walk: true });

describe('C4 GardenLayerRegistration.overlay receives the garden state', () => {
  it('passes the C2 garden state (read only) to the overlay', () => {
    expectTypeOf<GardenOverlayProps>().toEqualTypeOf<{
      readonly gardenState: GardenState;
      readonly sendHeart?: () => void;
      readonly finale?: boolean; readonly heartPulse?: number;
      readonly portrait?: (demo: boolean) => import('react').ReactNode;
    }>();
    expectTypeOf<NonNullable<GardenLayerRegistration['overlay']>>().toEqualTypeOf<
      ComponentType<GardenOverlayProps>
    >();
  });

  it('accepts an overlay that reads the mode (U6 Festival layer)', () => {
    const seen: string[] = [];
    const festival: GardenLayerRegistration = {
      id: 'festival',
      attach: () => noTap,
      overlay: ({ gardenState }) => {
        seen.push(gardenState.mode);
        return null;
      },
    };
    expect(festival.overlay).toBeTypeOf('function');
  });

  it('still accepts an overlay that takes no values (U4 flower layer)', () => {
    const flowers: GardenLayerRegistration = {
      id: 'flowers',
      attach: () => noTap,
      overlay: function FlowerOverlayPiece() {
        return null;
      },
    };
    expect(flowers.overlay).toBeTypeOf('function');
  });

  it('a layer may still leave the overlay out', () => {
    const plain: GardenLayerRegistration = { id: 'plain', attach: () => noTap };
    expect(plain.overlay).toBeUndefined();
  });
});
