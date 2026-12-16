// BR4.2 to BR4.6: the mode tab buttons, the Memory condition and the undo time.
import { describe, expect, it } from 'vitest';
import {
  countdownSeconds,
  dayAfterWeddingMs,
  errorCodeOf,
  formatRemaining,
  IDLE,
  memoryAllowed,
  modeTabReducer,
  undoRemainingMs,
  type ModeTabEvent,
  type ModeTabView,
} from '../../domain/mode-tab-state';

const run = (events: ModeTabEvent[], from: ModeTabView = IDLE) =>
  events.reduce(modeTabReducer, from);
const press: ModeTabEvent = { type: 'press', action: 'startFestival', at: 0 };

describe('modeTabReducer', () => {
  it('a release before 2 s goes back to idle with the "hold longer" note', () => {
    expect(run([press, { type: 'release', at: 1_999 }])).toEqual({
      phase: 'idle',
      notice: 'holdLonger',
      noticeFor: 'startFestival',
    });
  });

  it('2 s of holding starts a 5 s countdown', () => {
    expect(run([press, { type: 'holdComplete', at: 2_000 }])).toEqual({
      phase: 'countdown',
      action: 'startFestival',
      countdownEndsAt: 7_000,
    });
  });

  it('cancel or leaving the screen during the countdown sends nothing', () => {
    const counting = run([press, { type: 'holdComplete', at: 2_000 }]);
    expect(modeTabReducer(counting, { type: 'cancel' })).toEqual(IDLE);
    expect(modeTabReducer(counting, { type: 'leave' })).toEqual(IDLE);
  });

  it('the countdown ends in requesting, then idle on success', () => {
    const requesting = run([press, { type: 'holdComplete', at: 2_000 }, { type: 'countdownDone' }]);
    expect(requesting).toEqual({ phase: 'requesting', action: 'startFestival' });
    expect(modeTabReducer(requesting, { type: 'succeeded' })).toEqual(IDLE);
  });

  it('an error goes to failed and, after the state is read again, idle keeps the error line', () => {
    const failed = run([
      press,
      { type: 'holdComplete', at: 2_000 },
      { type: 'countdownDone' },
      { type: 'failed', code: 'FESTIVAL_NOT_READY' },
    ]);
    expect(failed).toMatchObject({ phase: 'failed', lastError: 'FESTIVAL_NOT_READY' });
    expect(modeTabReducer(failed, { type: 'reloaded' })).toEqual({
      phase: 'idle',
      notice: 'FESTIVAL_NOT_READY',
      noticeFor: 'startFestival',
    });
  });

  it('a second press while one button works is ignored', () => {
    const pressing = run([press]);
    expect(modeTabReducer(pressing, { type: 'press', action: 'toMemory', at: 10 })).toBe(pressing);
  });

  it('unknown error codes read as INTERNAL', () => {
    expect(errorCodeOf('WHATEVER')).toBe('INTERNAL');
    expect(errorCodeOf('NETWORK')).toBe('NETWORK');
  });

  it('counts the countdown down in whole seconds', () => {
    const counting = run([press, { type: 'holdComplete', at: 2_000 }]);
    expect(countdownSeconds(counting, 2_000)).toBe(5);
    expect(countdownSeconds(counting, 6_100)).toBe(1);
    expect(countdownSeconds(IDLE, 0)).toBeNull();
  });
});

describe('memoryAllowed (BR4.5, U3 BR2.2)', () => {
  const base = { mode: 'normal' as const, festivalEndedAt: null, weddingDate: '2027-02-27' };

  it('opens once the Festival ended', () => {
    expect(memoryAllowed({ ...base, festivalEndedAt: '2027-02-27T05:00:00.000Z', nowMs: 0 })).toBe(
      true,
    );
  });

  it('opens at 00:00 KST the day after the wedding, not a millisecond before', () => {
    const boundary = Date.parse('2027-02-27T15:00:00.000Z');
    expect(dayAfterWeddingMs('2027-02-27')).toBe(boundary);
    expect(memoryAllowed({ ...base, nowMs: boundary - 1 })).toBe(false);
    expect(memoryAllowed({ ...base, nowMs: boundary })).toBe(true);
  });

  it('stays closed during the Festival and in Memory Garden', () => {
    const late = Date.parse('2027-03-01T00:00:00.000Z');
    expect(memoryAllowed({ ...base, mode: 'festival', nowMs: late })).toBe(false);
    expect(memoryAllowed({ ...base, mode: 'memory', nowMs: late })).toBe(false);
  });
});

describe('undo time (BR4.4)', () => {
  it('counts from the server time and formats as m:ss, rounded up', () => {
    const now = Date.parse('2027-02-27T03:00:12.000Z');
    const left = undoRemainingMs('2027-02-27T03:01:00.000Z', now);
    expect(left).toBe(48_000);
    expect(formatRemaining(left)).toBe('0:48');
    expect(formatRemaining(59_001)).toBe('1:00');
    expect(undoRemainingMs('2027-02-27T03:00:00.000Z', now)).toBe(0);
    expect(undoRemainingMs(null, now)).toBe(0);
  });
});
