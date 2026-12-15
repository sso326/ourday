// BR3.2 sizes (plan Step 10).
import { describe, expect, it } from 'vitest';
import { fitInside } from '../../domain/resize';
import { DISPLAY_LONG_EDGE, THUMB_LONG_EDGE } from '../../domain/photo-limits';

describe('fitInside', () => {
  it('1601 px wide becomes 1600', () => {
    expect(fitInside({ width: 1601, height: 900 }, DISPLAY_LONG_EDGE)).toEqual({
      width: 1600,
      height: 899,
    });
  });
  it('800 px stays as it is (never enlarged)', () => {
    expect(fitInside({ width: 800, height: 600 }, DISPLAY_LONG_EDGE)).toEqual({
      width: 800,
      height: 600,
    });
  });
  it('a portrait photo is limited on its height', () => {
    expect(fitInside({ width: 3000, height: 4000 }, DISPLAY_LONG_EDGE)).toEqual({
      width: 1200,
      height: 1600,
    });
  });
  it('the thumbnail long edge is 400 px', () => {
    expect(fitInside({ width: 1600, height: 1200 }, THUMB_LONG_EDGE)).toEqual({
      width: 400,
      height: 300,
    });
  });
  it('keeps at least 1 px on a very thin picture and answers 0x0 for an empty one', () => {
    expect(fitInside({ width: 10_000, height: 2 }, DISPLAY_LONG_EDGE)).toEqual({
      width: 1600,
      height: 1,
    });
    expect(fitInside({ width: 0, height: 5 }, DISPLAY_LONG_EDGE)).toEqual({ width: 0, height: 0 });
  });
});
