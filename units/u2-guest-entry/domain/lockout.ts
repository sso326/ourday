/**
 * Recovery code lockout rules (BR5.1~BR5.4). Pure: the repository applies the
 * same rule atomically in one SQL statement, and the service reads the result
 * through `lockStatus`.
 */

/** BR5.2 (Proposed): five wrong codes in a row lock code entry for ten minutes. */
export const MAX_FAILURES = 5;
export const LOCK_MS = 10 * 60 * 1000;

export interface LockoutState {
  /** Wrong codes since the last success or lock (0..4). */
  readonly failedCount: number;
  /** Null or in the past: not locked. */
  readonly lockedUntil: Date | null;
}

export type LockStatus =
  { readonly locked: true; readonly retryAfterSeconds: number } | { readonly locked: false };

/** BR5.1, BR5.4: locked only while lockedUntil is still ahead of `now`. */
export function lockStatus(state: LockoutState | null, now: Date): LockStatus {
  if (!state?.lockedUntil) return { locked: false };
  const leftMs = state.lockedUntil.getTime() - now.getTime();
  if (leftMs <= 0) return { locked: false };
  return { locked: true, retryAfterSeconds: Math.ceil(leftMs / 1000) };
}

/**
 * BR5.2, BR5.4: the state after one more wrong code. The fifth wrong code
 * locks for ten minutes and starts the count again from 0. A locked state does
 * not change (codes are not checked while locked).
 */
export function afterFailure(state: LockoutState | null, now: Date): LockoutState {
  const current = state ?? { failedCount: 0, lockedUntil: null };
  if (lockStatus(current, now).locked) return current;
  const failedCount = current.failedCount + 1;
  if (failedCount >= MAX_FAILURES) {
    return { failedCount: 0, lockedUntil: new Date(now.getTime() + LOCK_MS) };
  }
  return { failedCount, lockedUntil: current.lockedUntil };
}

/** BR5.3: a right code clears the device's count and lock. */
export function afterSuccess(): LockoutState {
  return { failedCount: 0, lockedUntil: null };
}
