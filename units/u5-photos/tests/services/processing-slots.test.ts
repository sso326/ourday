// BR2.7 processing slots (plan Step 13).
import { describe, expect, it } from 'vitest';
import { createProcessingSlots } from '../../server/records/processing-slots';
import { ManualClock, ManualTimers } from '../support/manual-clock';

function setUp() {
  const clock = new ManualClock();
  const timers = new ManualTimers(clock);
  const slots = createProcessingSlots({
    monotonicMs: () => clock.monotonicMs(),
    schedule: timers.schedule,
  });
  return { clock, timers, slots };
}

describe('processing slots', () => {
  it('gives two slots at once, queues two, refuses the fifth at once', async () => {
    const { slots } = setUp();
    const a = await slots.acquire();
    const b = await slots.acquire();
    expect(a.ok && b.ok).toBe(true);
    void slots.acquire();
    void slots.acquire();
    expect(slots.waiting()).toBe(2);
    expect(await slots.acquire()).toEqual({ ok: false, waitedMs: 0 });
  });

  it('hands a released slot to the first waiter with its waited time', async () => {
    const { slots, clock } = setUp();
    const a = await slots.acquire();
    await slots.acquire();
    const waiter = slots.acquire();
    clock.advance(3_000);
    if (a.ok) a.lease.release();
    const got = await waiter;
    expect(got.ok && got.lease.waitedMs).toBe(3_000);
    expect(slots.inUse()).toBe(2);
    expect(slots.waiting()).toBe(0);
  });

  it('a waiter gives up after 10 seconds; releasing twice does nothing', async () => {
    const { slots, timers } = setUp();
    const a = await slots.acquire();
    await slots.acquire();
    const waiter = slots.acquire();
    timers.fire(9_999);
    expect(slots.waiting()).toBe(1);
    timers.fire(1);
    expect(await waiter).toEqual({ ok: false, waitedMs: 10_000 });
    if (a.ok) {
      a.lease.release();
      a.lease.release();
    }
    expect(slots.inUse()).toBe(1);
  });
});
