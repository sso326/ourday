/**
 * Message write limit (BR3.3): 5 writes per guest in any 60 seconds. Pure: the
 * caller keeps the times per guest (in memory, infrastructure design) and runs
 * check, save and record for one guest one at a time, so concurrent requests
 * cannot pass 5 together. Only successful writes are recorded.
 */
export const WRITE_LIMIT = 5;
export const WRITE_WINDOW_MS = 60_000;

/** Times still inside the window ending at `nowMs` (older ones are dropped). */
export function recentWrites(times: readonly number[], nowMs: number): number[] {
  return times.filter((t) => nowMs - t < WRITE_WINDOW_MS);
}

export function canWrite(times: readonly number[], nowMs: number): boolean {
  return recentWrites(times, nowMs).length < WRITE_LIMIT;
}

/** The times to keep after a successful write at `nowMs`. */
export function recordWrite(times: readonly number[], nowMs: number): number[] {
  return [...recentWrites(times, nowMs), nowMs];
}
