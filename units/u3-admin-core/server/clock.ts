/**
 * Time source for U3. Same shape as U1's clock (not imported), so apps/web can
 * pass one clock to both Units and tests can move time exactly.
 */
export interface Clock {
  /** Wall-clock time (UTC). */
  now(): Date;
  /** Monotonic milliseconds; never goes backwards. */
  monotonicMs(): number;
}

export const systemClock: Clock = {
  now: () => new Date(),
  monotonicMs: () => performance.now(),
};
