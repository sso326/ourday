/**
 * What the venue screen shows and when it reads (rules.md BR3.4 to BR3.7; functional-spec
 * "큰 화면" state chart):
 *
 * - festival: the celebration frame; normal before any end: "곧 두 사람의 매화가 핍니다";
 *   normal after an end, or memory: "와 주셔서 고맙습니다" (domain venueViewOf).
 * - The garden state the venue garden hands over does not refresh festivalEndedAt on a
 *   gardenStateChanged, so on a change to normal the venue reads its frame once and picks
 *   the screen from that answer (BR3.4, BR3.5).
 * - Every list read (each round end, and every 30 s while the frame is not playing) also
 *   brings the mode and festivalEndedAt, so a missed notification is caught up (BR3.5).
 * - A heartbeat goes out at once and every 30 s, also while the screen is not visible
 *   (BR3.7).
 * - A dropped connection or a failed read keeps the screen as it is (BR3.6). An ended admin
 *   session shows "관리자 로그인이 풀렸어요" with a way back to the login.
 */
import type { GardenState } from '@contracts/garden-state';
import { HEARTBEAT_MS, VENUE_IDLE_SYNC_MS } from '../../domain/festival-limits';
import type { FramePool } from '../../domain/frame-round';
import { isAccessError } from '../../domain/frame-timing';
import { venueViewOf, type VenueView } from '../../domain/venue-view';
import { createFrameStore, type FrameStore } from '../frame-store';
import type { FestivalTimers } from '../timers';
import type { VenueApi } from './venue-api';

export interface VenueStoreState {
  readonly view: VenueView | null;
}

export interface VenueStore {
  readonly frames: FrameStore;
  getState(): VenueStoreState;
  subscribe(listener: () => void): () => void;
  setGardenState(state: GardenState): void;
  hideMessage(messageId: string): void;
  catchUp(): void;
  dispose(): void;
}

export function createVenueStore(options: {
  readonly api: VenueApi;
  readonly timers: FestivalTimers;
  readonly random: () => number;
}): VenueStore {
  const { api, timers } = options;
  const listeners = new Set<() => void>();
  let state: VenueStoreState = { view: null };
  let knownEndedAt: string | null = null;
  let lastKey: string | null = null;
  let started = false;
  let cancelHeartbeat: (() => void) | null = null;
  let cancelSync: (() => void) | null = null;

  const set = (view: VenueView) => {
    if (state.view === view) return;
    state = { view };
    for (const listener of [...listeners]) listener();
  };

  function lock() {
    frames.stop();
    cancelHeartbeat?.();
    cancelSync?.();
    cancelHeartbeat = null;
    cancelSync = null;
    set('locked');
  }

  /** Takes in a list answer: the mode and festivalEndedAt of that moment decide the screen. */
  function applyPool(pool: FramePool) {
    if (state.view === 'locked') return;
    if (pool.festivalEndedAt !== undefined) knownEndedAt = pool.festivalEndedAt;
    const view = venueViewOf(pool.mode, knownEndedAt);
    if (view === 'festival') {
      set('festival');
      frames.start();
    } else {
      frames.stop();
      set(view);
    }
  }

  const frames = createFrameStore({
    read: () => api.readFrame(),
    timers,
    random: options.random,
    onPool: (pool) => {
      if (pool.mode !== 'festival') applyPool(pool);
    },
    onDenied: lock,
  });

  async function syncOnce() {
    const answer = await api.readFrame().catch(() => null);
    if (answer === null) return;
    if (answer.ok) applyPool(answer.value);
    else if (isAccessError(answer.error.code)) lock();
  }

  function heartbeatLoop() {
    void api
      .heartbeat()
      .then((answer) => {
        if (!answer.ok && isAccessError(answer.error.code)) lock();
      })
      .catch(() => undefined);
    if (state.view === 'locked') return;
    cancelHeartbeat = timers.schedule(heartbeatLoop, HEARTBEAT_MS);
  }

  function syncLoop() {
    cancelSync = timers.schedule(() => {
      if (state.view !== 'festival' && state.view !== 'locked') void syncOnce();
      if (state.view !== 'locked') syncLoop();
    }, VENUE_IDLE_SYNC_MS);
  }

  return {
    frames,
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setGardenState(garden) {
      if (state.view === 'locked') return;
      const key = `${garden.mode}|${garden.modeChangedAt ?? ''}`;
      if (key === lastKey) return;
      const first = lastKey === null;
      lastKey = key;
      if (first) {
        // sessionReady carries the whole garden state, festivalEndedAt included.
        knownEndedAt = garden.festivalEndedAt;
        started = true;
        heartbeatLoop();
        syncLoop();
      }
      if (garden.mode === 'festival') {
        set('festival');
        frames.start();
        return;
      }
      frames.stop();
      set(venueViewOf(garden.mode, knownEndedAt));
      if (!first && garden.mode === 'normal') void syncOnce();
    },
    hideMessage: (messageId) => frames.hideMessage(messageId),
    catchUp() {
      if (!started || state.view === 'locked') return;
      if (state.view === 'festival') frames.catchUp();
      else void syncOnce();
    },
    dispose() {
      cancelHeartbeat?.();
      cancelSync?.();
      frames.stop();
    },
  };
}
