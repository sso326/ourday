import { describe, expect, it } from 'vitest';
import { WISH_DURATION_MS, wishFrame } from '../../client/garden/wish-celebration';

describe('fountain wish celebration', () => {
  it('starts and ends cleanly with a visible celebration between', () => {
    expect(WISH_DURATION_MS).toBe(3000);
    expect(wishFrame(0).hearts).toHaveLength(0);
    expect(wishFrame(1).hearts).toHaveLength(0);
    expect(wishFrame(1).sparks).toHaveLength(0);
    expect(wishFrame(.42).hearts.length).toBeGreaterThanOrEqual(3);
    expect(wishFrame(.42).sparks.length).toBeGreaterThanOrEqual(4);
  });

  it('rises, spreads and fades without leaving the fountain area', () => {
    const early = wishFrame(.3);
    const later = wishFrame(.6);
    expect(early.hearts[0]!.y).toBeGreaterThan(later.hearts[0]!.y);
    expect(early.ripple.width).toBeLessThan(later.ripple.width);
    for (let step = 0; step <= 100; step++) {
      const { hearts, sparks, ripple } = wishFrame(step / 100);
      for (const particle of [...hearts, ...sparks]) {
        expect(particle.alpha).toBeGreaterThanOrEqual(0);
        expect(particle.alpha).toBeLessThanOrEqual(1);
        expect(Math.abs(particle.x)).toBeLessThanOrEqual(46);
        expect(particle.y).toBeGreaterThanOrEqual(-76);
      }
      expect(ripple.width).toBeLessThanOrEqual(100);
    }
  });
});
