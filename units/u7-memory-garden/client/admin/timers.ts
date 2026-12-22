/**
 * The timers the 기록 보관 tab uses, in one small shape so tests drive them by hand.
 * `schedule` returns the function that cancels the timer.
 */
export interface TabTimers {
  schedule(fn: () => void, ms: number): () => void;
}

export const browserTimers: TabTimers = {
  schedule: (fn, ms) => {
    const handle = setTimeout(fn, ms);
    return () => clearTimeout(handle);
  },
};
