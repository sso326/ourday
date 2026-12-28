import { afterEach, describe, expect, it, vi } from 'vitest';
import { guestRenderScale, observeGardenSize, renderSize } from '../../client/garden/render-size';

afterEach(() => vi.restoreAllMocks());

describe('retina garden viewport', () => {
  it('keeps exact CSS sizes on an iPhone at 3x without fractional sprite scaling', () => {
    const dpr = guestRenderScale(3);
    expect(renderSize(393, 852, dpr)).toEqual({ width: 1179, height: 2556 });
    expect(renderSize(852, 393, dpr)).toEqual({ width: 2556, height: 1179 });
    expect(guestRenderScale(4)).toBe(3);
    expect(guestRenderScale(NaN)).toBe(1);
    expect(renderSize(0, 393, 3)).toBeNull();
    expect(renderSize(852.7, 393.3, 3)).toEqual({ width: 2556, height: 1179 });
  });

  it('coalesces viewport events, ignores zero-size rotation frames and cleans up', () => {
    const host = document.createElement('div');
    let width = 393;
    let height = 852;
    Object.defineProperties(host, { clientWidth: { get: () => width }, clientHeight: { get: () => height } });
    let pending: FrameRequestCallback | undefined;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(fn => { pending = fn; return 1; });
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    let size = renderSize(width, height, 3)!;
    const resize = vi.fn(next => { size = next; });
    const stop = observeGardenSize(host, 3, () => size, resize);
    pending?.(0);
    expect(resize).not.toHaveBeenCalled();
    width = 0;
    window.dispatchEvent(new Event('orientationchange'));
    pending?.(0);
    expect(resize).not.toHaveBeenCalled();
    width = 852; height = 393;
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('orientationchange'));
    pending?.(0);
    expect(resize).toHaveBeenCalledExactlyOnceWith({ width: 2556, height: 1179 });
    window.dispatchEvent(new Event('resize'));
    stop();
    expect(cancel).toHaveBeenCalled();
  });
});
