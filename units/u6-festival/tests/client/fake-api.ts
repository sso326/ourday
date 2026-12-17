/**
 * Stand-ins for U6's browser API calls in screen tests (unit-test-instructions "흉내 내기
 * 기준"): answers come from the test, every call is recorded, an answer can be held back.
 * Also hand-driven timers and a fixed random function, so the 8-second turns, the 30-second
 * floor and the shuffles are exact.
 */
import type { Result } from '@contracts/common';
import type { FestivalApi } from '../../client/festival-api';
import type { VenueApi } from '../../client/venue/venue-api';
import type { FrameMessage, FramePhoto, FramePool } from '../../domain/frame-round';

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = (code: string, retryable = false): Result<never> => ({
  ok: false,
  error: { code, retryable, message: `test ${code}` },
});

export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

export const message = (id: string, text = `메시지 ${id}`, nickname = '수아'): FrameMessage => ({
  messageId: id,
  nickname,
  text,
});

export const photo = (
  id: string,
  urlExpiresAt = '2027-02-27T04:00:00.000Z',
  nickname = '민준',
): FramePhoto => ({
  photoId: id,
  nickname,
  url: `https://store.test/photos/${id}/display.jpg?signature=a`,
  urlExpiresAt,
});

export const pool = (overrides: Partial<FramePool> = {}): FramePool => ({
  mode: 'festival',
  messages: [],
  photos: [],
  photosUnavailable: false,
  readAt: '2027-02-27T03:00:00.000Z',
  ...overrides,
});

type Answer<T> = Result<T> | Promise<Result<T>>;

export interface FakeFestivalApi {
  readonly api: FestivalApi;
  calls: number;
  answer: () => Answer<FramePool>;
}

export function createFakeFestivalApi(initial: Partial<FramePool> = {}): FakeFestivalApi {
  const fake: FakeFestivalApi = {
    calls: 0,
    answer: () => ok(pool(initial)),
    api: {
      readFrame: async () => {
        fake.calls += 1;
        return fake.answer();
      },
    },
  };
  return fake;
}

export interface FakeVenueApi {
  readonly api: VenueApi;
  frameCalls: number;
  heartbeats: number;
  answer: () => Answer<FramePool>;
  heartbeatAnswer: () => Answer<null>;
}

export function createFakeVenueApi(initial: Partial<FramePool> = {}): FakeVenueApi {
  const fake: FakeVenueApi = {
    frameCalls: 0,
    heartbeats: 0,
    answer: () => ok(pool({ festivalEndedAt: null, ...initial })),
    heartbeatAnswer: () => ok(null),
    api: {
      readFrame: async () => {
        fake.frameCalls += 1;
        return fake.answer();
      },
      heartbeat: async () => {
        fake.heartbeats += 1;
        return fake.heartbeatAnswer();
      },
    },
  };
  return fake;
}

/**
 * Hand-driven timers with a clock: `advance(ms)` moves time and runs every timer that came
 * due, in order (timers set by a running timer run too when they fall inside the step).
 */
export class FakeTimers {
  nowMs = Date.parse('2027-02-27T03:00:00.000Z');
  private next = 1;
  private readonly pending = new Map<number, { at: number; fn: () => void }>();

  readonly now = (): number => this.nowMs;

  readonly schedule = (fn: () => void, ms: number): (() => void) => {
    const id = this.next++;
    this.pending.set(id, { at: this.nowMs + ms, fn });
    return () => void this.pending.delete(id);
  };

  get size(): number {
    return this.pending.size;
  }

  advance(ms: number): void {
    const end = this.nowMs + ms;
    for (;;) {
      const due = [...this.pending.entries()]
        .filter(([, t]) => t.at <= end)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      this.pending.delete(due[0]);
      this.nowMs = Math.max(this.nowMs, due[1].at);
      due[1].fn();
    }
    this.nowMs = end;
  }
}

/** Lets pending promises (fake API answers) settle. */
export const settle = async (rounds = 5): Promise<void> => {
  for (let i = 0; i < rounds; i += 1) await Promise.resolve();
};

/** A fixed "random" that keeps the input order when used by the domain shuffle. */
export const noShuffle = (): number => 0.999999;
