/**
 * Reloads an open garden page once when the retention end comes (rules.md BR4.6; entities.md
 * BulkDeletionStatus "서버 시각 차이"): the page then gets the farewell page from the server.
 * - The server time is measured once from the Date header of /healthz (no new guest API); if
 *   that fails, the device clock is used, and the server still decides (its guard answers by
 *   its own clock only, BR4.1).
 * - One timer up to closesAt, never longer than a day at a time (browser timers cannot wait
 *   more than about 24.8 days), checked again when the page becomes visible.
 * - It reloads at most once per page session for one closesAt: if the server still gives the
 *   garden after the reload (its clock is behind), it does not reload again.
 */
import { retentionWindow } from '../domain/retention-window';

export const MAX_TIMER_MS = 24 * 60 * 60 * 1000;
export const HEALTH_PATH = '/healthz';
const MEMORY_KEY = 'ourday-u7-reloaded';

export interface ReloadDeps {
  /** The Date header of a /healthz answer, or null. */
  readonly serverDate: () => Promise<string | null>;
  /** Device time in ms. */
  readonly now: () => number;
  /** Runs fn after ms; returns a cancel function. */
  readonly schedule: (fn: () => void, ms: number) => () => void;
  readonly reload: () => void;
  /** Calls the listener when the page becomes visible; returns a remover. */
  readonly onVisible: (listener: () => void) => () => void;
  /** Page-session memory (sessionStorage in the browser). */
  readonly memory: { get(key: string): string | null; set(key: string, value: string): void };
}

export interface RetentionReload {
  /** Starts watching for the retention end of this retentionUntil; a second call does nothing. */
  start(retentionUntil: string): Promise<void>;
  stop(): void;
}

export function createRetentionReload(deps: ReloadDeps): RetentionReload {
  let started = false;
  let closesAtMs = Number.NaN;
  let offsetMs = 0;
  let cancel: (() => void) | null = null;
  let removeVisible: (() => void) | null = null;
  let done = false;

  function check() {
    cancel?.();
    cancel = null;
    if (done) return;
    const remaining = closesAtMs - (deps.now() + offsetMs);
    if (remaining <= 0) {
      done = true;
      deps.memory.set(MEMORY_KEY, String(closesAtMs));
      deps.reload();
      return;
    }
    cancel = deps.schedule(check, Math.min(remaining, MAX_TIMER_MS));
  }

  return {
    async start(retentionUntil) {
      if (started) return;
      started = true;
      const window = retentionWindow(retentionUntil);
      if (!window.ok) return;
      closesAtMs = Date.parse(window.value.closesAt);
      if (deps.memory.get(MEMORY_KEY) === String(closesAtMs)) {
        done = true;
        return;
      }
      try {
        const header = await deps.serverDate();
        const serverMs = header === null ? Number.NaN : Date.parse(header);
        if (Number.isFinite(serverMs)) offsetMs = serverMs - deps.now();
      } catch {
        offsetMs = 0;
      }
      removeVisible = deps.onVisible(check);
      check();
    },
    stop() {
      cancel?.();
      cancel = null;
      removeVisible?.();
      removeVisible = null;
      done = true;
    },
  };
}

/** The browser's pieces: fetch, setTimeout, location.reload, visibilitychange, sessionStorage. */
export function browserReloadDeps(): ReloadDeps {
  return {
    async serverDate() {
      const response = await fetch(HEALTH_PATH, { method: 'HEAD', cache: 'no-store' });
      return response.headers.get('date');
    },
    now: () => Date.now(),
    schedule(fn, ms) {
      const id = window.setTimeout(fn, ms);
      return () => window.clearTimeout(id);
    },
    reload: () => window.location.reload(),
    onVisible(listener) {
      const handler = () => {
        if (document.visibilityState === 'visible') listener();
      };
      document.addEventListener('visibilitychange', handler);
      return () => document.removeEventListener('visibilitychange', handler);
    },
    memory: {
      get(key) {
        try {
          return window.sessionStorage.getItem(key);
        } catch {
          return null;
        }
      },
      set(key, value) {
        try {
          window.sessionStorage.setItem(key, value);
        } catch {
          // Private mode without storage: the page may reload once more at most.
        }
      },
    },
  };
}
