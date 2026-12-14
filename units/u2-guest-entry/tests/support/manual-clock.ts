/**
 * Test clock (U2's own copy; Units never share test tools). Wall time and
 * monotonic time move together and only when a test calls advance(), so the
 * 10-minute lockout and the 25 s silence limit are checked without waiting.
 */
export class ManualClock {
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
}
