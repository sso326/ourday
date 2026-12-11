/**
 * Admin login lock (BR1.2): 5 failures in a row for the same login id key lock
 * it for 15 minutes. While locked, attempts are refused without comparing the
 * password. Counting starts again from 0 after the lock ends, and after 15 quiet
 * minutes without a lock (the same quiet time after which the daily clean-up may
 * remove the record, BR1.6). A success removes the record.
 *
 * server/access/login-throttle-repository.ts applies the same rule in one SQL
 * statement so concurrent failures are each counted.
 */
export const MAX_LOGIN_FAILURES = 5;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;
/**
 * At most this many lock records are kept. When a new record pushes the count
 * over, the records with the oldest lastFailedAt are removed (BR1.2), so a flood
 * of made-up login ids cannot grow the table without end.
 */
export const MAX_THROTTLE_ROWS = 1000;

export const LOGIN_THROTTLE_POLICY = {
  maxFailures: MAX_LOGIN_FAILURES,
  lockMs: LOGIN_LOCK_MS,
  maxRows: MAX_THROTTLE_ROWS,
} as const;

export interface ThrottleState {
  readonly failedCount: number;
  readonly lastFailedAt: Date | null;
  readonly lockedUntil: Date | null;
}

/** Locked strictly before lockedUntil; at lockedUntil exactly the lock is over. */
export function isLocked(state: ThrottleState | null, now: Date): boolean {
  return state?.lockedUntil != null && now.getTime() < state.lockedUntil.getTime();
}

/** Whether the next failure starts counting from 1 again. */
export function countRestarts(state: ThrottleState | null, now: Date): boolean {
  if (!state) return true;
  if (state.lockedUntil !== null) return state.lockedUntil.getTime() <= now.getTime();
  return (
    state.lastFailedAt === null || state.lastFailedAt.getTime() <= now.getTime() - LOGIN_LOCK_MS
  );
}

/** The state after one more failure at `now`. An active lock is kept as it is. */
export function afterFailure(state: ThrottleState | null, now: Date): ThrottleState {
  const failedCount = countRestarts(state, now) ? 1 : (state?.failedCount ?? 0) + 1;
  let lockedUntil: Date | null = null;
  if (state && isLocked(state, now)) lockedUntil = state.lockedUntil;
  else if (failedCount >= MAX_LOGIN_FAILURES) lockedUntil = new Date(now.getTime() + LOGIN_LOCK_MS);
  return { failedCount, lastFailedAt: now, lockedUntil };
}

/** Clean-up rule (BR1.6): not locked and the last failure is 15 minutes or more ago. */
export function isStale(state: ThrottleState, now: Date): boolean {
  return !isLocked(state, now) && countRestarts({ ...state, lockedUntil: null }, now);
}
