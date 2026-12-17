import type { Clock } from '../../server/clock';

/**
 * Test clock. Wall time and monotonic time move together and only when a test calls
 * advance() or setWall(), so the 60-second venue link and the one-minute undo are
 * checked exactly, without waiting.
 */
export class ManualClock implements Clock {
  private wallMs: number;
  private monoMs = 1_000_000;

  constructor(startIso = '2027-02-27T03:00:00.000Z') {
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
