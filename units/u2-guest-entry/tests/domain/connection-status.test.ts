import { describe, expect, it } from 'vitest';
import {
  attemptNow,
  attemptStarted,
  CONNECTED,
  DISCONNECTED_AFTER_MS,
  dropped,
  isAttemptDue,
  nextWakeAt,
  reconnected,
  RECONNECT_INTERVAL_MS,
  tick,
} from '../../domain/connection-status';

const T0 = 1_000_000;

describe('connection status (BR7.1~BR7.3)', () => {
  it('a drop from connected is reconnecting with an attempt due at once', () => {
    const status = dropped(CONNECTED, T0);
    expect(status).toEqual({ state: 'reconnecting', disconnectedSince: T0, nextAttemptAt: T0 });
    expect(isAttemptDue(status, T0)).toBe(true);
  });

  it('after an attempt the next one is due 10 seconds later', () => {
    const started = attemptStarted(dropped(CONNECTED, T0), T0);
    expect(started.nextAttemptAt).toBe(T0 + RECONNECT_INTERVAL_MS);
    expect(isAttemptDue(started, T0 + 9_999)).toBe(false);
    expect(isAttemptDue(started, T0 + 10_000)).toBe(true);
  });

  it('a failed attempt (another drop) keeps the drop time and the next attempt time', () => {
    const started = attemptStarted(dropped(CONNECTED, T0), T0);
    const failedAgain = dropped(started, T0 + 2_000);
    expect(failedAgain.disconnectedSince).toBe(T0);
    expect(failedAgain.nextAttemptAt).toBe(T0 + RECONNECT_INTERVAL_MS);
  });

  it('turns disconnected exactly at 30 seconds after the drop', () => {
    const started = attemptStarted(dropped(CONNECTED, T0), T0);
    expect(tick(started, T0 + DISCONNECTED_AFTER_MS - 1).state).toBe('reconnecting');
    expect(tick(started, T0 + DISCONNECTED_AFTER_MS).state).toBe('disconnected');
  });

  it('wakes up at the earlier of the next attempt and the 30-second mark', () => {
    const started = attemptStarted(dropped(CONNECTED, T0), T0 + 25_000);
    expect(nextWakeAt(started)).toBe(T0 + 30_000);
    const disconnected = tick(attemptStarted(dropped(CONNECTED, T0), T0 + 30_000), T0 + 30_000);
    expect(disconnected.state).toBe('disconnected');
    expect(nextWakeAt(disconnected)).toBe(T0 + 40_000);
    expect(nextWakeAt(CONNECTED)).toBeNull();
  });

  it('attempt now makes an attempt due at once, but not while connected', () => {
    const started = attemptStarted(dropped(CONNECTED, T0), T0);
    expect(isAttemptDue(attemptNow(started, T0 + 3_000), T0 + 3_000)).toBe(true);
    expect(attemptNow(CONNECTED, T0)).toBe(CONNECTED);
    expect(isAttemptDue(CONNECTED, T0)).toBe(false);
  });

  it('connected again clears everything', () => {
    expect(reconnected()).toEqual({
      state: 'connected',
      disconnectedSince: null,
      nextAttemptAt: null,
    });
  });
});
