import { describe, expect, it } from 'vitest';
import {
  afterFailure,
  isLocked,
  isStale,
  LOGIN_LOCK_MS,
  type ThrottleState,
} from '../../domain/login-throttle';

const T0 = new Date('2027-02-27T00:00:00.000Z');
const at = (ms: number) => new Date(T0.getTime() + ms);

function failTimes(n: number, ms = 0): ThrottleState {
  let state: ThrottleState | null = null;
  for (let i = 0; i < n; i += 1) state = afterFailure(state, at(ms));
  if (!state) throw new Error('no state');
  return state;
}

describe('login lock (BR1.2)', () => {
  it('the 4th failure does not lock', () => {
    const fourth = failTimes(4);
    expect(fourth).toEqual({ failedCount: 4, lastFailedAt: T0, lockedUntil: null });
    expect(isLocked(fourth, T0)).toBe(false);
  });

  it('the 5th failure locks for exactly 15 minutes', () => {
    const fifth = failTimes(5);
    expect(fifth.lockedUntil).toEqual(at(LOGIN_LOCK_MS));
    expect(isLocked(fifth, at(LOGIN_LOCK_MS - 1))).toBe(true);
  });

  it('at 15 minutes on the dot the lock is over and counting starts from 1', () => {
    const fifth = failTimes(5);
    expect(isLocked(fifth, at(LOGIN_LOCK_MS))).toBe(false);
    expect(afterFailure(fifth, at(LOGIN_LOCK_MS))).toEqual({
      failedCount: 1,
      lastFailedAt: at(LOGIN_LOCK_MS),
      lockedUntil: null,
    });
  });

  it('a failure while locked keeps the existing lock end', () => {
    const fifth = failTimes(5);
    expect(afterFailure(fifth, at(60_000)).lockedUntil).toEqual(at(LOGIN_LOCK_MS));
  });

  it('15 quiet minutes without a lock start the count again; 1 ms less does not', () => {
    const three = failTimes(3);
    expect(afterFailure(three, at(LOGIN_LOCK_MS - 1)).failedCount).toBe(4);
    expect(afterFailure(three, at(LOGIN_LOCK_MS)).failedCount).toBe(1);
  });

  it('no record means not locked and a first failure counts 1', () => {
    expect(isLocked(null, T0)).toBe(false);
    expect(afterFailure(null, T0).failedCount).toBe(1);
  });

  it('a record is stale for clean-up only when unlocked and quiet for 15 minutes', () => {
    expect(isStale(failTimes(2), at(LOGIN_LOCK_MS))).toBe(true);
    expect(isStale(failTimes(2), at(LOGIN_LOCK_MS - 1))).toBe(false);
    expect(isStale(failTimes(5), at(LOGIN_LOCK_MS - 1))).toBe(false);
    expect(isStale(failTimes(5), at(LOGIN_LOCK_MS))).toBe(true);
  });
});
