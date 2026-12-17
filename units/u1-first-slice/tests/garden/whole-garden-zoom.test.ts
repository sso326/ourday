/**
 * Zoom for the guest app's whole-garden view (U7 BR2.2, U7 code generation plan Step 2-3):
 * the whole 1152 x 576 garden fits a phone or tablet screen, so the zoom may be a fraction
 * below 1. The venue screen keeps its whole-number fitWholeGardenZoom (U6 BR3.3).
 * Written before the implementation.
 */
import { describe, expect, it } from 'vitest';
import { WORLD_HEIGHT, WORLD_WIDTH } from '@contracts/garden-realtime';
import { fitWholeGardenZoom, wholeGardenFitZoom } from '../../client/garden/view-variant';

/** The garden drawn at this zoom fits the screen, and one side touches the screen edge. */
function expectFits(width: number, height: number): number {
  const zoom = wholeGardenFitZoom(width, height);
  expect(WORLD_WIDTH * zoom).toBeLessThanOrEqual(width + 1e-9);
  expect(WORLD_HEIGHT * zoom).toBeLessThanOrEqual(height + 1e-9);
  const touches =
    Math.abs(WORLD_WIDTH * zoom - width) < 1e-6 || Math.abs(WORLD_HEIGHT * zoom - height) < 1e-6;
  expect(touches).toBe(true);
  return zoom;
}

describe('wholeGardenFitZoom', () => {
  it('fits the whole garden on a phone held upright (390 x 844), below 1', () => {
    const zoom = expectFits(390, 844);
    expect(zoom).toBeCloseTo(390 / WORLD_WIDTH, 10);
    expect(zoom).toBeLessThan(1);
  });

  it('fits the whole garden on a phone turned sideways (844 x 390), limited by the height', () => {
    const zoom = expectFits(844, 390);
    expect(zoom).toBeCloseTo(390 / WORLD_HEIGHT, 10);
    expect(zoom).toBeLessThan(1);
  });

  it('fits the whole garden on a tablet, upright and sideways', () => {
    expect(expectFits(768, 1024)).toBeCloseTo(768 / WORLD_WIDTH, 10);
    expect(expectFits(1024, 768)).toBeCloseTo(1024 / WORLD_WIDTH, 10);
  });

  it('is the exact fraction, not rounded to a whole number', () => {
    expect(Number.isInteger(wholeGardenFitZoom(390, 844))).toBe(false);
    expect(wholeGardenFitZoom(WORLD_WIDTH, WORLD_HEIGHT)).toBe(1);
  });

  it('is 1 for a size of 0, a negative size, or a size that is not a number', () => {
    expect(wholeGardenFitZoom(0, 844)).toBe(1);
    expect(wholeGardenFitZoom(390, 0)).toBe(1);
    expect(wholeGardenFitZoom(-390, 844)).toBe(1);
    expect(wholeGardenFitZoom(Number.NaN, 844)).toBe(1);
    expect(wholeGardenFitZoom(390, Number.POSITIVE_INFINITY)).toBe(1);
  });

  it('leaves the venue screen zoom as it was: whole numbers, never below 1', () => {
    expect(fitWholeGardenZoom(390, 844)).toBe(1);
    expect(fitWholeGardenZoom(2560, 1440)).toBe(2);
  });
});
