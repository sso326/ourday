/**
 * Time source for U6. Same shape as the other Units' clocks (not imported), so apps/web
 * passes one clock to every Unit and tests can move time exactly.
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
