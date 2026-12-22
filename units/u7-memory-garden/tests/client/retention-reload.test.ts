// rules.md BR4.6: an open garden page reloads once at the retention end, by the server time.
import { describe, expect, it } from 'vitest';
import {
  createRetentionReload,
  MAX_TIMER_MS,
  type ReloadDeps,
} from '../../client/retention-reload';

const CLOSES_AT_MS = Date.parse('2028-02-27T15:00:00.000Z');

function fakeDeps(options: { deviceNow: number; serverDate?: string | null | 'throw' }) {
  let now = options.deviceNow;
  const timers: Array<{ at: number; fn: () => void; cancelled: boolean }> = [];
  const visible: Array<() => void> = [];
  const memory = new Map<string, string>();
  let reloads = 0;
  const deps: ReloadDeps = {
    serverDate: async () => {
      if (options.serverDate === 'throw') throw new Error('offline');
      return options.serverDate ?? null;
    },
    now: () => now,
    schedule(fn, ms) {
      const timer = { at: now + ms, fn, cancelled: false };
      timers.push(timer);
      return () => {
        timer.cancelled = true;
      };
    },
    reload: () => {
      reloads += 1;
    },
    onVisible(listener) {
      visible.push(listener);
      return () => visible.splice(visible.indexOf(listener), 1);
    },
    memory: { get: (k) => memory.get(k) ?? null, set: (k, v) => void memory.set(k, v) },
  };
  return {
    deps,
    memory,
    reloads: () => reloads,
    pending: () => timers.filter((t) => !t.cancelled),
    /** Moves device time and runs due timers. */
    advance(ms: number) {
      now += ms;
      for (const timer of [...timers]) {
        if (!timer.cancelled && timer.at <= now) {
          timer.cancelled = true;
          timer.fn();
        }
      }
    },
    becomeVisible: () => [...visible].forEach((l) => l()),
    /** Moves device time without running timers (a sleeping device). */
    sleepTo(at: number) {
      now = at;
    },
  };
}

describe('retention reload', () => {
  it('waits until closesAt by the server time (Date header) and reloads once', async () => {
    // The device is 10 minutes behind the server.
    const server = CLOSES_AT_MS - 60_000;
    const fake = fakeDeps({
      deviceNow: server - 600_000,
      serverDate: new Date(server).toUTCString(),
    });
    const reload = createRetentionReload(fake.deps);
    await reload.start('2028-02-27');
    expect(fake.pending()[0]?.at).toBe(server - 600_000 + 60_000);
    fake.advance(59_999);
    expect(fake.reloads()).toBe(0);
    fake.advance(1);
    expect(fake.reloads()).toBe(1);
    fake.advance(MAX_TIMER_MS);
    fake.becomeVisible();
    expect(fake.reloads()).toBe(1);
  });

  it('never sets a timer longer than a day, and checks again each day', async () => {
    const fake = fakeDeps({ deviceNow: CLOSES_AT_MS - 40 * MAX_TIMER_MS, serverDate: null });
    await createRetentionReload(fake.deps).start('2028-02-27');
    expect(fake.pending()[0]?.at).toBe(CLOSES_AT_MS - 39 * MAX_TIMER_MS);
    fake.advance(MAX_TIMER_MS);
    expect(fake.pending()).toHaveLength(1);
    expect(fake.reloads()).toBe(0);
  });

  it('checks again when the page becomes visible (timers may sleep in the background)', async () => {
    const fake = fakeDeps({ deviceNow: CLOSES_AT_MS - 5_000, serverDate: null });
    await createRetentionReload(fake.deps).start('2028-02-27');
    // The device slept: time moved without the timer running.
    fake.sleepTo(CLOSES_AT_MS + 1);
    fake.becomeVisible();
    expect(fake.reloads()).toBe(1);
  });

  it('reloads at once when the page opens after closesAt, but not again after that reload', async () => {
    const first = fakeDeps({ deviceNow: CLOSES_AT_MS + 1_000, serverDate: null });
    await createRetentionReload(first.deps).start('2028-02-27');
    expect(first.reloads()).toBe(1);
    // The reloaded page still got the garden (the server clock is behind): no second reload.
    const second = fakeDeps({ deviceNow: CLOSES_AT_MS + 2_000, serverDate: null });
    for (const [k, v] of first.memory) second.memory.set(k, v);
    await createRetentionReload(second.deps).start('2028-02-27');
    expect(second.reloads()).toBe(0);
    expect(second.pending()).toHaveLength(0);
  });

  it('uses the device clock when /healthz cannot be read', async () => {
    const fake = fakeDeps({ deviceNow: CLOSES_AT_MS - 1_000, serverDate: 'throw' });
    await createRetentionReload(fake.deps).start('2028-02-27');
    fake.advance(1_000);
    expect(fake.reloads()).toBe(1);
  });

  it('does nothing for a date that is not a date, and a second start is ignored', async () => {
    const fake = fakeDeps({ deviceNow: CLOSES_AT_MS + 1, serverDate: null });
    const reload = createRetentionReload(fake.deps);
    await reload.start('soon');
    await reload.start('2028-02-27');
    expect(fake.reloads()).toBe(0);
  });

  it('stop() cancels the timer', async () => {
    const fake = fakeDeps({ deviceNow: CLOSES_AT_MS - 1_000, serverDate: null });
    const reload = createRetentionReload(fake.deps);
    await reload.start('2028-02-27');
    reload.stop();
    fake.advance(2_000);
    expect(fake.reloads()).toBe(0);
  });
});
