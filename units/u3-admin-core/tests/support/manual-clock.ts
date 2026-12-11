import type { Clock } from '../../server/clock';

/**
 * Test clock. Wall time and monotonic time move together and only when a test
 * calls advance() or setWall(), so the 1-minute undo, 15-minute lock, 60-day
 * session and Korea-time date edges can be checked exactly.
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
