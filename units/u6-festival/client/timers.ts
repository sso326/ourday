/**
 * The clock and timers U6 screens use, in one small shape so tests drive them by hand.
 * `schedule` returns the function that cancels the timer.
 */
export interface FestivalTimers {
  now(): number;
  schedule(fn: () => void, ms: number): () => void;
}

export const browserTimers: FestivalTimers = {
  now: () => Date.now(),
  schedule: (fn, ms) => {
    const handle = setTimeout(fn, ms);
    return () => clearTimeout(handle);
  },
};

/** Whether the person asked for less motion (BR2.6). */
export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
