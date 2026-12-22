/**
 * Time source for U7. Same shape as the other Units' clocks (not imported), so apps/web
 * passes one clock to every Unit and tests can move time exactly. The retention end is
 * judged by this server clock only, never by a time the browser sends (rules.md BR4.1).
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
