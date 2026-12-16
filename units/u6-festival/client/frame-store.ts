/**
 * The celebration frame player, shared by the guest frame and the venue frame
 * (functional-spec W3; rules.md BR1.3 to BR1.8):
 *
 * - A round is built from the last list (domain buildRound). The list is read again at
 *   the end of a round, but never more often than every 30 s; in between the last list is
 *   reused.
 * - Each turn lasts 8 s. Photos whose URL closes too soon, or that failed to load, are
 *   passed over (BR1.4, BR1.7).
 * - Pause stops the turns; resuming a round that began 4 minutes ago or more starts a new
 *   one with a fresh read (BR1.4). Swiping moves within the round (BR1.5).
 * - A messageHidden takes the message out of the list and the round at once, also while it
 *   is on screen (BR1.6).
 * - Nothing to show: no frame, and the list is read again in 30 s (BR1.8).
 * - A read that fails keeps the last list; an access error (the guest's or the admin's
 *   access ran out) hides the frame and stops reading.
 *
 * Time and timers are injected so tests drive the 8-second turns by hand.
 */
import type { Result } from '@contracts/common';
import { ITEM_MS } from '../domain/festival-limits';
import {
  buildRound,
  emptyCycle,
  withoutMessage,
  type FrameCycle,
  type FrameItem,
  type FramePool,
} from '../domain/frame-round';
import {
  isAccessError,
  mayReadAgain,
  nextPlayableIndex,
  nextReadWhenEmptyMs,
  resumeNeedsNewRound,
} from '../domain/frame-timing';
import type { FestivalTimers } from './timers';

export type FrameStatus = 'idle' | 'loading' | 'playing' | 'empty' | 'denied';

export interface FrameState {
  readonly status: FrameStatus;
  readonly items: readonly FrameItem[];
  readonly index: number;
  readonly paused: boolean;
  /** The code of the access error when status is denied. */
  readonly deniedCode: string | null;
}

export interface FrameStore {
  getState(): FrameState;
  subscribe(listener: () => void): () => void;
  /** Reads the list now (so a later start can play at once) without starting turns. */
  prefetch(): void;
  start(): void;
  stop(): void;
  pause(): void;
  resume(): void;
  next(): void;
  previous(): void;
  hideMessage(messageId: string): void;
  photoFailed(photoId: string): void;
  /** After a reconnect or coming back to the app: read again and start a new round. */
  catchUp(): void;
}

export interface FrameStoreOptions {
  readonly read: () => Promise<Result<FramePool>>;
  readonly timers: FestivalTimers;
  readonly random: () => number;
  /** Every list that arrived (the venue uses it to follow the mode). */
  readonly onPool?: (pool: FramePool) => void;
  /** An access error arrived. */
  readonly onDenied?: (code: string) => void;
}

const IDLE: FrameState = { status: 'idle', items: [], index: 0, paused: false, deniedCode: null };

export function createFrameStore(options: FrameStoreOptions): FrameStore {
  const { timers } = options;
  const listeners = new Set<() => void>();
  let state: FrameState = IDLE;
  let running = false;
  let pool: FramePool | null = null;
  let lastReadAt: number | null = null;
  let cycle: FrameCycle = emptyCycle();
  let roundStartedAt = 0;
  let failedPhotos = new Set<string>();
  let cancelTimer: (() => void) | null = null;
  let readToken = 0;
  let reading: Promise<void> | null = null;

  const set = (next: Partial<FrameState>) => {
    state = { ...state, ...next };
    for (const listener of [...listeners]) listener();
  };
  const clearTimer = () => {
    cancelTimer?.();
    cancelTimer = null;
  };
  const later = (fn: () => void, ms: number) => {
    clearTimer();
    cancelTimer = timers.schedule(() => {
      cancelTimer = null;
      fn();
    }, ms);
  };

  /** Reads the list; resolves when the answer was taken in (or ignored as stale). */
  function read(): Promise<void> {
    if (reading) return reading;
    const token = ++readToken;
    reading = options
      .read()
      .catch(
        () => ({ ok: false, error: { code: 'NETWORK', retryable: true, message: '' } }) as const,
      )
      .then((answer) => {
        if (token !== readToken) return;
        if (answer.ok) {
          pool = answer.value;
          lastReadAt = timers.now();
          options.onPool?.(answer.value);
        } else if (isAccessError(answer.error.code)) {
          running = false;
          clearTimer();
          pool = null;
          set({ ...IDLE, status: 'denied', deniedCode: answer.error.code });
          options.onDenied?.(answer.error.code);
        }
      })
      .finally(() => {
        if (token === readToken) reading = null;
      });
    return reading;
  }

  function playRound(): void {
    if (!running) return;
    if (pool === null) {
      set({ status: 'empty', items: [], index: 0 });
      later(newRound, nextReadWhenEmptyMs());
      return;
    }
    const now = timers.now();
    const built = buildRound(pool, cycle, { random: options.random, nowMs: now });
    cycle = built.cycle;
    failedPhotos = new Set();
    roundStartedAt = now;
    const first = nextPlayableIndex(built.items, 0, now, failedPhotos);
    if (first === null) {
      set({ status: 'empty', items: [], index: 0, paused: false });
      later(newRound, nextReadWhenEmptyMs());
      return;
    }
    set({ status: 'playing', items: built.items, index: first, paused: false });
    later(advance, ITEM_MS);
  }

  /** The end of a round: read again (30 s floor) and build the next one. */
  function newRound(): void {
    if (!running) return;
    if (!mayReadAgain(lastReadAt, timers.now())) {
      playRound();
      return;
    }
    if (state.status !== 'playing') set({ status: pool === null ? 'loading' : state.status });
    void read().then(() => {
      if (running) playRound();
    });
  }

  function advance(): void {
    if (!running || state.status !== 'playing' || state.paused) return;
    const next = nextPlayableIndex(state.items, state.index + 1, timers.now(), failedPhotos);
    if (next === null) {
      newRound();
      return;
    }
    set({ index: next });
    later(advance, ITEM_MS);
  }

  function step(delta: 1 | -1): void {
    if (state.status !== 'playing' || state.items.length === 0) return;
    const now = timers.now();
    let i = state.index;
    for (let n = 0; n < state.items.length; n += 1) {
      i = (i + delta + state.items.length) % state.items.length;
      const item = state.items[i];
      if (!item) continue;
      if (item.kind === 'photo' && failedPhotos.has(item.photoId)) continue;
      if (nextPlayableIndex(state.items, i, now, failedPhotos) === i) break;
    }
    set({ index: i });
    if (!state.paused) later(advance, ITEM_MS);
  }

  /** Takes items out of the round; the turn on screen moves to the next playable one. */
  function dropFromRound(keep: (item: FrameItem) => boolean): void {
    if (state.status !== 'playing') return;
    const current = state.items[state.index];
    const items = state.items.filter(keep);
    if (items.length === state.items.length) return;
    let index = current && keep(current) ? items.indexOf(current) : state.index;
    if (items.length === 0) {
      set({ items: [], index: 0 });
      newRound();
      return;
    }
    if (current && !keep(current)) {
      const next = nextPlayableIndex(items, index, timers.now(), failedPhotos);
      if (next === null) {
        set({ items, index: Math.min(index, items.length - 1) });
        newRound();
        return;
      }
      index = next;
      set({ items, index });
      if (!state.paused) later(advance, ITEM_MS);
      return;
    }
    set({ items, index });
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    prefetch() {
      if (running || !mayReadAgain(lastReadAt, timers.now())) return;
      void read();
    },
    start() {
      if (running) return;
      running = true;
      set({ ...IDLE, status: pool === null ? 'loading' : 'idle' });
      if (reading) {
        void reading.then(() => {
          if (running && state.status !== 'playing') newRound();
        });
        return;
      }
      newRound();
    },
    stop() {
      running = false;
      readToken += 1;
      reading = null;
      clearTimer();
      cycle = emptyCycle();
      set(IDLE);
    },
    pause() {
      if (state.status !== 'playing' || state.paused) return;
      clearTimer();
      set({ paused: true });
    },
    resume() {
      if (state.status !== 'playing' || !state.paused) return;
      set({ paused: false });
      if (resumeNeedsNewRound(roundStartedAt, timers.now())) {
        lastReadAt = null;
        newRound();
        return;
      }
      later(advance, ITEM_MS);
    },
    next: () => step(1),
    previous: () => step(-1),
    hideMessage(messageId) {
      if (pool) pool = withoutMessage(pool, messageId);
      dropFromRound((item) => item.kind !== 'message' || item.messageId !== messageId);
    },
    photoFailed(photoId) {
      failedPhotos.add(photoId);
      const current = state.items[state.index];
      if (state.status === 'playing' && current?.kind === 'photo' && current.photoId === photoId)
        advance();
    },
    catchUp() {
      lastReadAt = null;
      if (!running) return;
      clearTimer();
      readToken += 1;
      reading = null;
      newRound();
    },
  };
}
