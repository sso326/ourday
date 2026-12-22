// rules.md BR4.1; project.md Mandated (one read, three retries, the server starts anyway);
// infrastructure design (read again at most every 30 seconds).
import { describe, expect, it } from 'vitest';
import { err, ok, type Result } from '@contracts/common';
import type { GardenState, GardenStateReader } from '@contracts/garden-state';
import { loadRetentionWindow } from '../../server/retention-window-loader';
import { createCapturingLogger } from '../support/capturing-logger';
import { ManualClock, recordingWait } from '../support/manual-clock';
import { GARDEN_STATE } from '../support/module-harness';

function reader(answers: Array<Result<GardenState> | 'throw'>) {
  let calls = 0;
  const source: GardenStateReader & { calls: () => number } = {
    calls: () => calls,
    async getGardenState() {
      const answer = answers[Math.min(calls, answers.length - 1)];
      calls += 1;
      if (answer === 'throw' || answer === undefined) throw new Error('db down: secret detail');
      return answer;
    },
  };
  return source;
}

const DOWN = err('INTERNAL', 'down', true);

describe('loadRetentionWindow', () => {
  it('reads once and logs the window with dates only', async () => {
    const logger = createCapturingLogger();
    const waits = recordingWait();
    const source = reader([ok(GARDEN_STATE)]);
    const loaded = await loadRetentionWindow({
      gardenState: source,
      clock: new ManualClock(),
      logger,
      wait: waits.wait,
    });
    expect(loaded.current()).toEqual({
      window: {
        retentionUntil: '2028-02-27',
        closesAt: '2028-02-27T15:00:00.000Z',
        requestedOn: '2028-02-28',
        dueOn: '2028-03-06',
      },
      weddingDate: '2027-02-27',
      venueName: GARDEN_STATE.weddingInfo.venueName,
      invitationUrl: GARDEN_STATE.weddingInfo.invitationUrl,
    });
    expect(source.calls()).toBe(1);
    expect(waits.waits).toEqual([]);
    expect(logger.find('retention.window')[0]?.obj).toMatchObject({
      closesAt: '2028-02-27T15:00:00.000Z',
    });
  });

  it('retries up to three times, one second apart, then starts without a window', async () => {
    const logger = createCapturingLogger();
    const waits = recordingWait();
    const source = reader([DOWN, 'throw', DOWN, DOWN]);
    const loaded = await loadRetentionWindow({
      gardenState: source,
      clock: new ManualClock(),
      logger,
      wait: waits.wait,
    });
    expect(loaded.current()).toBeNull();
    expect(source.calls()).toBe(4);
    expect(waits.waits).toEqual([1000, 1000, 1000]);
    expect(logger.find('retention.window_retry')).toHaveLength(4);
    expect(logger.find('retention.window_unavailable')).toHaveLength(1);
    expect(logger.text()).not.toContain('secret detail');
  });

  it('succeeds on a retry', async () => {
    const waits = recordingWait();
    const loaded = await loadRetentionWindow({
      gardenState: reader([DOWN, ok(GARDEN_STATE)]),
      clock: new ManualClock(),
      logger: createCapturingLogger(),
      wait: waits.wait,
    });
    expect(loaded.current()?.window.closesAt).toBe('2028-02-27T15:00:00.000Z');
    expect(waits.waits).toEqual([1000]);
  });

  it('treats a retentionUntil that is not a date as a failed read', async () => {
    const bad = {
      ...GARDEN_STATE,
      weddingInfo: { ...GARDEN_STATE.weddingInfo, retentionUntil: 'soon' },
    };
    const logger = createCapturingLogger();
    const loaded = await loadRetentionWindow({
      gardenState: reader([ok(bad)]),
      clock: new ManualClock(),
      logger,
      wait: recordingWait().wait,
    });
    expect(loaded.current()).toBeNull();
    expect(logger.find('retention.window_retry')[0]?.obj.errorCode).toBe('INVALID_INPUT');
  });

  it('after a failed start, reads again only once 30 seconds passed, and keeps the window once read', async () => {
    const clock = new ManualClock();
    const source = reader([DOWN, DOWN, DOWN, DOWN, DOWN, ok(GARDEN_STATE)]);
    const loaded = await loadRetentionWindow({
      gardenState: source,
      clock,
      logger: createCapturingLogger(),
      wait: recordingWait().wait,
    });
    expect(await loaded.ensure()).toBeNull();
    expect(source.calls()).toBe(4);
    clock.advance(30_000);
    expect(await loaded.ensure()).toBeNull();
    expect(source.calls()).toBe(5);
    clock.advance(29_999);
    expect(await loaded.ensure()).toBeNull();
    expect(source.calls()).toBe(5);
    clock.advance(1);
    expect((await loaded.ensure())?.window.requestedOn).toBe('2028-02-28');
    expect(source.calls()).toBe(6);
    clock.advance(60_000);
    await loaded.ensure();
    expect(source.calls()).toBe(6);
  });

  it('shares one read between two callers at once', async () => {
    const clock = new ManualClock();
    const source = reader([DOWN, DOWN, DOWN, DOWN, ok(GARDEN_STATE)]);
    const loaded = await loadRetentionWindow({
      gardenState: source,
      clock,
      logger: createCapturingLogger(),
      wait: recordingWait().wait,
    });
    clock.advance(30_000);
    const [a, b] = await Promise.all([loaded.ensure(), loaded.ensure()]);
    expect(a).not.toBeNull();
    expect(b).toBe(a);
    expect(source.calls()).toBe(5);
  });
});
