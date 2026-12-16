/**
 * U1 garden view on the venue screen (U6 functional design "공유 계약과 다른 폴더에 필요한
 * 변경" 1, U6 BR3.3): a fixed camera that shows all 36 x 18 tiles at the largest whole-number
 * zoom, no own avatar, and no walking on taps. Other guests are still drawn. These are the
 * view decisions garden-scene.ts follows; the screen (venue connection path, other guests,
 * C4 layers and realtime subscriptions) is checked in tests/client/venue-mode.test.tsx.
 */
import { describe, expect, it } from 'vitest';
import { WORLD_HEIGHT, WORLD_WIDTH } from '@contracts/garden-realtime';
import {
  cameraFor,
  fitWholeGardenZoom,
  GUEST_ZOOM,
  VARIANT_BEHAVIOUR,
} from '../../client/garden/view-variant';

describe('fitWholeGardenZoom', () => {
  it('is the largest whole number that fits the 1152 x 576 garden in the screen', () => {
    expect(fitWholeGardenZoom(1920, 1080)).toBe(1);
    expect(fitWholeGardenZoom(2560, 1440)).toBe(2);
    expect(fitWholeGardenZoom(3840, 2160)).toBe(3);
    expect(fitWholeGardenZoom(WORLD_WIDTH * 2, WORLD_HEIGHT * 2)).toBe(2);
  });

  it('is limited by the narrower side', () => {
    // Wide enough for 3x, only tall enough for 2x.
    expect(fitWholeGardenZoom(WORLD_WIDTH * 3, WORLD_HEIGHT * 2 + 10)).toBe(2);
    // Tall enough for 3x, only wide enough for 1x.
    expect(fitWholeGardenZoom(WORLD_WIDTH + 1, WORLD_HEIGHT * 3)).toBe(1);
  });

  it('never goes below 1, even on a screen smaller than the garden or before it has a size', () => {
    expect(fitWholeGardenZoom(390, 844)).toBe(1);
    expect(fitWholeGardenZoom(0, 0)).toBe(1);
    expect(fitWholeGardenZoom(Number.NaN, 600)).toBe(1);
  });
});

describe('camera per variant', () => {
  it('venue: fixed on the middle of the garden at the fitted zoom, not following anyone', () => {
    expect(cameraFor('venue', { width: 2560, height: 1440 })).toEqual({
      zoom: 2,
      followSelf: false,
      centre: { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 },
    });
  });

  it('guest: the fixed guest zoom, following the own avatar (unchanged)', () => {
    expect(cameraFor('guest', { width: 390, height: 844 })).toEqual({
      zoom: GUEST_ZOOM,
      followSelf: true,
      centre: null,
    });
    expect(GUEST_ZOOM).toBe(2);
  });
});

describe('what each variant draws and does', () => {
  it('venue: no own avatar, no walking on taps, other guests drawn', () => {
    expect(VARIANT_BEHAVIOUR.venue).toEqual({
      drawsSelf: false,
      walksOnTap: false,
      drawsOtherGuests: true,
    });
  });

  it('guest: own avatar, walks on taps, other guests drawn (unchanged)', () => {
    expect(VARIANT_BEHAVIOUR.guest).toEqual({
      drawsSelf: true,
      walksOnTap: true,
      drawsOtherGuests: true,
    });
  });
});
