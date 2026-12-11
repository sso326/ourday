/** Time source for the server. Injected so tests can move time without waiting. */
export interface Clock {
  /** Wall-clock time (UTC). */
  now(): Date;
  /** Monotonic milliseconds; never goes backwards (BR5.7 speed check, BR5.9 heartbeat). */
  monotonicMs(): number;
}

export const systemClock: Clock = {
  now: () => new Date(),
  monotonicMs: () => performance.now(),
};
