import type { ScreenSize } from './view-variant';

/** Native retina backing pixels, bounded for guest device memory/GPU use. Venue stays 1x. */
export function guestRenderScale(dpr: number): number {
  return Number.isFinite(dpr) ? Math.max(1, Math.min(3, Math.round(dpr))) : 1;
}

/** CSS layout pixels are kept separate from the canvas backing store and camera coordinates. */
export function renderSize(width: number, height: number, density: number): ScreenSize | null {
  const w = Math.floor(width);
  const h = Math.floor(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1) return null;
  return { width: w * density, height: h * density };
}

/**
 * iOS can change its layout viewport after orientationchange and during toolbar
 * animations, without a new ordinary window resize. Watch the actual game parent,
 * coalesce signals into one frame, and never resize to a transient zero dimension.
 * Phaser's resize updates the backing buffer, camera viewport and pointer mapping together.
 */
export function observeGardenSize(
  element: HTMLElement,
  density: number,
  current: () => ScreenSize,
  resize: (size: ScreenSize) => void,
): () => void {
  let frame: number | null = null;
  const sync = () => {
    frame = null;
    const next = renderSize(element.clientWidth, element.clientHeight, density);
    if (!next) return;
    const previous = current();
    if (next.width !== previous.width || next.height !== previous.height) resize(next);
  };
  const schedule = () => {
    if (frame === null) frame = requestAnimationFrame(sync);
  };
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
  observer?.observe(element);
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', schedule);
  const visualViewport = window.visualViewport;
  visualViewport?.addEventListener('resize', schedule);
  schedule();
  return () => {
    observer?.disconnect();
    window.removeEventListener('resize', schedule);
    window.removeEventListener('orientationchange', schedule);
    visualViewport?.removeEventListener('resize', schedule);
    if (frame !== null) cancelAnimationFrame(frame);
  };
}
