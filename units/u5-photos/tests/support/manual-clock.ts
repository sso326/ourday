import type { Clock } from '../../server/clock';

/**
 * Test clock. Wall time and monotonic time move together and only when a test
 * calls advance() or setWall(), so the one-minute five-photo limit and the
 * ten-minute signing windows are checked exactly, without waiting.
 */
export class ManualClock implements Clock {
  private wallMs: number;
  private monoMs = 1_000_000;

  constructor(startIso = '2027-01-05T03:00:00.000Z') {
    this.wallMs = Date.parse(startIso);
  }

  now(): Date {
    return new Date(this.wallMs);
  }

  monotonicMs(): number {
    return this.monoMs;
  }

  advance(ms: number): void {
    this.wallMs += ms;
    this.monoMs += ms;
  }

  setWall(iso: string): void {
    const next = Date.parse(iso);
    if (next > this.wallMs) this.monoMs += next - this.wallMs;
    this.wallMs = next;
  }
}

/**
 * A hand-driven timer queue for the ten-second slot wait (processing-slots.ts):
 * `fire(ms)` moves the clock and runs every timer that came due, in order.
 */
export class ManualTimers {
  private next = 1;
  private readonly pending = new Map<number, { at: number; fn: () => void }>();

  constructor(private readonly clock: ManualClock) {}

  readonly schedule = (fn: () => void, ms: number): (() => void) => {
    const id = this.next++;
    this.pending.set(id, { at: this.clock.monotonicMs() + ms, fn });
    return () => void this.pending.delete(id);
  };

  get size(): number {
    return this.pending.size;
  }

  fire(ms: number): void {
    this.clock.advance(ms);
    const due = [...this.pending.entries()]
      .filter(([, t]) => t.at <= this.clock.monotonicMs())
      .sort((a, b) => a[1].at - b[1].at);
    for (const [id, timer] of due) {
      this.pending.delete(id);
      timer.fn();
    }
  }
}
