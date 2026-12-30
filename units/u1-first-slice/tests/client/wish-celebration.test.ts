import { describe, expect, it } from 'vitest';
import { WISH_CAMERA_SETTLE_MS, WISH_DURATION_MS, fountainDrops, wishFrame } from '../../client/garden/wish-celebration';

describe('fountain wish celebration', () => {
  it('animates water continuously and keeps reduced feedback local', () => {
    expect(fountainDrops(0,false)[0]?.y).not.toBe(fountainDrops(800,false)[0]?.y);
    expect(fountainDrops(0,true)[0]?.y).toBe(fountainDrops(800,true)[0]?.y);
    expect(fountainDrops(0,true)[0]?.alpha).not.toBe(fountainDrops(800,true)[0]?.alpha);
    expect(wishFrame(.2,true).hearts[0]!.alpha).toBeLessThan(wishFrame(.5,true).hearts[0]!.alpha);
    expect(wishFrame(1,true).hearts[0]!.alpha).toBe(0);
  });

  it('waits for the camera, builds a visible celebration, then fades completely', () => {
    expect(WISH_DURATION_MS).toBe(3500);
    const settling = wishFrame(WISH_CAMERA_SETTLE_MS / WISH_DURATION_MS);
    expect(settling.hearts).toHaveLength(0);
    expect(settling.sparks).toHaveLength(0);
    expect(settling.ripples).toHaveLength(0);
    expect(wishFrame(1).hearts).toHaveLength(0);
    expect(wishFrame(1).sparks).toHaveLength(0);
    expect(wishFrame(1).ripples).toHaveLength(0);
    expect(wishFrame(.50).hearts.length).toBeGreaterThanOrEqual(3);
    expect(wishFrame(.50).sparks.length).toBeGreaterThanOrEqual(4);
    expect(wishFrame(.50).ripples).toHaveLength(2);
  });

  it('starts the particles close to the water and eases them upward and outward', () => {
    const early = wishFrame(.16);
    const later = wishFrame(.60);
    expect(early.hearts[0]!.y).toBeGreaterThan(-10);
    expect(early.hearts[0]!.y).toBeGreaterThan(later.hearts[0]!.y);
    expect(early.ripples[0]!.width).toBeLessThan(later.ripples[0]!.width);
    const firstStar = wishFrame(.24).sparks[0]!;
    expect(Math.abs(firstStar.x)).toBeLessThan(20);
    expect(firstStar.y).toBeGreaterThan(-18);
    for (let step = 0; step <= 100; step++) {
      const { hearts, sparks, ripples } = wishFrame(step / 100);
      for (const particle of [...hearts, ...sparks]) {
        expect(particle.alpha).toBeGreaterThanOrEqual(0);
        expect(particle.alpha).toBeLessThanOrEqual(1);
        expect(Math.abs(particle.x)).toBeLessThanOrEqual(46);
        expect(particle.y).toBeGreaterThanOrEqual(-80);
      }
      for (const ripple of ripples) expect(ripple.width).toBeLessThanOrEqual(100);
    }
  });
});
