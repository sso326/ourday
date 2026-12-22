import type { Clock } from '../../server/clock';

/** The retention end: 2028-02-28 00:00 in Korea (rules.md BR4.1). */
export const CLOSES_AT = '2028-02-27T15:00:00.000Z';
/** One hour before the retention end: guests can still register and plant. */
export const BEFORE_CLOSE = '2028-02-27T14:00:00.000Z';
/** The day after the wedding (Korea time): Memory Garden may be switched on. */
export const AFTER_WEDDING = '2027-02-28T03:00:00.000Z';

/**
 * Test clock. Wall time and monotonic time move together and only when a test calls
 * advance() or setWall(), so the retention end, the 30-second re-read and the retries are
 * checked exactly, without waiting.
 */
export class ManualClock implements Clock {
  private wallMs: number;
  private monoMs = 1_000_000;

  constructor(startIso = AFTER_WEDDING) {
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

/** A start-up wait that records how long each wait was and returns at once. */
export function recordingWait(): { readonly waits: number[]; wait(ms: number): Promise<void> } {
  const waits: number[] = [];
  return {
    waits,
    wait: async (ms) => {
      waits.push(ms);
    },
  };
}
