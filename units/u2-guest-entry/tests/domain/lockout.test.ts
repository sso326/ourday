import { describe, expect, it } from 'vitest';
import {
  afterFailure,
  afterSuccess,
  LOCK_MS,
  lockStatus,
  MAX_FAILURES,
  type LockoutState,
} from '../../domain/lockout';

const NOW = new Date('2027-01-05T03:00:00.000Z');
const at = (ms: number) => new Date(NOW.getTime() + ms);

function failTimes(times: number, now = NOW, start: LockoutState | null = null): LockoutState {
  let state = start;
  for (let i = 0; i < times; i += 1) state = afterFailure(state, now);
  return state as LockoutState;
}

describe('recovery lockout rules (BR5.1~BR5.4)', () => {
  it('counts up to four wrong codes without locking', () => {
    const state = failTimes(4);
    expect(state).toEqual({ failedCount: 4, lockedUntil: null });
    expect(lockStatus(state, NOW)).toEqual({ locked: false });
  });

  it('the fifth wrong code locks for ten minutes and starts the count again', () => {
    expect(MAX_FAILURES).toBe(5);
    const state = failTimes(5);
    expect(state).toEqual({ failedCount: 0, lockedUntil: at(LOCK_MS) });
    expect(lockStatus(state, NOW)).toEqual({ locked: true, retryAfterSeconds: 600 });
  });

  it('while locked, more wrong codes change nothing and the time left goes down', () => {
    const locked = failTimes(5);
    expect(afterFailure(locked, at(60_000))).toBe(locked);
    expect(lockStatus(locked, at(60_000))).toEqual({ locked: true, retryAfterSeconds: 540 });
    expect(lockStatus(locked, at(LOCK_MS - 1))).toEqual({ locked: true, retryAfterSeconds: 1 });
  });

  it('after ten minutes it is open and counts again from 0', () => {
    const locked = failTimes(5);
    expect(lockStatus(locked, at(LOCK_MS))).toEqual({ locked: false });
    const next = afterFailure(locked, at(LOCK_MS));
    expect(next.failedCount).toBe(1);
    expect(lockStatus(next, at(LOCK_MS))).toEqual({ locked: false });
    expect(failTimes(4, at(LOCK_MS), next)).toMatchObject({ failedCount: 0 });
  });

  it('a right code clears the count', () => {
    expect(afterSuccess()).toEqual({ failedCount: 0, lockedUntil: null });
    const cleared = afterFailure(afterSuccess(), NOW);
    expect(cleared.failedCount).toBe(1);
  });

  it('no row at all is open', () => {
    expect(lockStatus(null, NOW)).toEqual({ locked: false });
    expect(afterFailure(null, NOW)).toEqual({ failedCount: 1, lockedUntil: null });
  });
});
