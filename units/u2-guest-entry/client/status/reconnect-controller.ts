/**
 * Reconnect controller (W8, S2; BR7.1~BR7.4). Drives the pure rules in
 * domain/connection-status.ts with one timer:
 * - a drop sets the chip to reconnecting and tries once at once, then every 10 s;
 * - the browser getting its network back or the page becoming visible tries at once;
 * - 30 s after the drop the state is disconnected (chip + G6), still trying;
 * - connected again: chip back, "다시 연결됐어요" for 3 s.
 * A close with a reason (sessionClosed) never reaches this controller (BR7.5).
 */
import type { StatusChipState } from '@contracts/guest-app-slots';
import {
  attemptNow,
  attemptStarted,
  CONNECTED,
  dropped as droppedStatus,
  isAttemptDue,
  nextWakeAt,
  reconnected,
  tick,
  type ConnectionState,
  type ConnectionStatus,
} from '../../domain/connection-status';

export const RECONNECTED_NOTICE_MS = 3_000;

export interface ReconnectSnapshot {
  readonly state: ConnectionState;
  /** "다시 연결됐어요" is showing. */
  readonly reconnectedNotice: boolean;
}

export interface ReconnectController {
  dropped(): void;
  connected(): void;
  /** "지금 다시 연결하기". */
  attemptNow(): void;
  /** Stops timers and listeners and returns to connected; usable again afterwards. */
  dispose(): void;
  getSnapshot(): ReconnectSnapshot;
  subscribe(listener: () => void): () => void;
}

type Listenable = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

export interface ReconnectControllerOptions {
  /** Opens a new connection (the garden screen closes the old one first). */
  readonly reconnect: () => void;
  readonly setStatusChip: (state: StatusChipState) => void;
  readonly now?: () => number;
  readonly setTimer?: (fn: () => void, ms: number) => unknown;
  readonly clearTimer?: (handle: unknown) => void;
  /** Where `online` is heard (window). */
  readonly network?: Listenable | null;
  /** Where `visibilitychange` is heard, and whether the page is visible (document). */
  readonly page?: (Listenable & { readonly visibilityState?: string }) | null;
}

export function createReconnectController(options: ReconnectControllerOptions): ReconnectController {
  const now = options.now ?? (() => Date.now());
  const setTimer =
    options.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms) as unknown);
  const clearTimer =
    options.clearTimer ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  const network = options.network === undefined ? globalThis.window ?? null : options.network;
  const page = options.page === undefined ? globalThis.document ?? null : options.page;

  let status: ConnectionStatus = CONNECTED;
  let notice = false;
  let snapshot: ReconnectSnapshot = { state: 'connected', reconnectedNotice: false };
  let wakeTimer: unknown = null;
  let noticeTimer: unknown = null;
  let listening = false;
  const listeners = new Set<() => void>();

  const publish = () => {
    if (snapshot.state === status.state && snapshot.reconnectedNotice === notice) return;
    snapshot = { state: status.state, reconnectedNotice: notice };
    for (const listener of listeners) listener();
  };
  const showChip = () => options.setStatusChip(status.state);

  const clearWake = () => {
    if (wakeTimer !== null) clearTimer(wakeTimer);
    wakeTimer = null;
  };
  const clearNotice = () => {
    if (noticeTimer !== null) clearTimer(noticeTimer);
    noticeTimer = null;
    notice = false;
  };

  const schedule = () => {
    clearWake();
    const at = nextWakeAt(status);
    if (at === null) return;
    wakeTimer = setTimer(wake, Math.max(0, at - now()));
  };

  const attempt = () => {
    status = attemptStarted(status, now());
    showChip();
    publish();
    schedule();
    options.reconnect();
  };

  function wake() {
    wakeTimer = null;
    status = tick(status, now());
    if (isAttemptDue(status, now())) {
      attempt();
      return;
    }
    showChip();
    publish();
    schedule();
  }

  const onOnline = () => controller.attemptNow();
  const onVisibility = () => {
    if (page?.visibilityState === undefined || page.visibilityState === 'visible')
      controller.attemptNow();
  };
  const listen = () => {
    if (listening) return;
    listening = true;
    network?.addEventListener('online', onOnline);
    page?.addEventListener('visibilitychange', onVisibility);
  };
  const unlisten = () => {
    if (!listening) return;
    listening = false;
    network?.removeEventListener('online', onOnline);
    page?.removeEventListener('visibilitychange', onVisibility);
  };

  const controller: ReconnectController = {
    dropped() {
      if (status.state === 'connected') clearNotice();
      status = droppedStatus(status, now());
      listen();
      if (isAttemptDue(status, now())) {
        attempt();
        return;
      }
      showChip();
      publish();
      schedule();
    },
    connected() {
      if (status.state === 'connected') return;
      clearWake();
      unlisten();
      status = reconnected();
      clearNotice();
      notice = true;
      noticeTimer = setTimer(() => {
        noticeTimer = null;
        notice = false;
        publish();
      }, RECONNECTED_NOTICE_MS);
      showChip();
      publish();
    },
    attemptNow() {
      if (status.state === 'connected') return;
      status = attemptNow(status, now());
      attempt();
    },
    dispose() {
      clearWake();
      clearNotice();
      unlisten();
      const was = status.state;
      status = CONNECTED;
      if (was !== 'connected') options.setStatusChip('connected');
      publish();
    },
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return controller;
}
