/**
 * The mode tab's buttons (functional-spec "모드 탭 버튼" state chart; entities.md ModeTabView;
 * rules.md BR4.2 to BR4.6). One button works at a time:
 *
 *   idle -press-> pressing -2 s-> countdown -5 s-> requesting -ok-> idle
 *                 pressing -released early-> idle (with the "hold for 2 s" note)
 *                 countdown -cancel / left the screen-> idle
 *                 requesting -error-> failed -state read again-> idle (the note stays)
 *
 * Also the Memory button's condition, the undo time left and the error lines.
 */
import type { Mode } from '@contracts/common';
import { COUNTDOWN_MS, HOLD_MS } from './festival-limits';

export const MODE_ACTIONS = ['startFestival', 'endFestival', 'toMemory'] as const;
export type ModeAction = (typeof MODE_ACTIONS)[number];

export type ModeTabNotice = 'holdLonger' | ModeTabErrorCode | null;

export type ModeTabErrorCode =
  | 'NOT_ADMIN'
  | 'SESSION_EXPIRED'
  | 'MODE_TRANSITION_NOT_ALLOWED'
  | 'UNDO_WINDOW_CLOSED'
  | 'FESTIVAL_NOT_READY'
  | 'NETWORK'
  | 'INTERNAL';

export type ModeTabView =
  | { readonly phase: 'idle'; readonly notice: ModeTabNotice; readonly noticeFor?: ModeAction }
  | { readonly phase: 'pressing'; readonly action: ModeAction; readonly pressedAt: number }
  | { readonly phase: 'countdown'; readonly action: ModeAction; readonly countdownEndsAt: number }
  | { readonly phase: 'requesting'; readonly action: ModeAction }
  | { readonly phase: 'failed'; readonly action: ModeAction; readonly lastError: ModeTabErrorCode };

export type ModeTabEvent =
  | { readonly type: 'press'; readonly action: ModeAction; readonly at: number }
  | { readonly type: 'release'; readonly at: number }
  | { readonly type: 'holdComplete'; readonly at: number }
  | { readonly type: 'cancel' }
  | { readonly type: 'leave' }
  | { readonly type: 'countdownDone' }
  | { readonly type: 'succeeded' }
  | { readonly type: 'failed'; readonly code: string }
  | { readonly type: 'reloaded' }
  | { readonly type: 'clearNotice' };

export const IDLE: ModeTabView = { phase: 'idle', notice: null };

const KNOWN_ERRORS: ReadonlySet<string> = new Set<ModeTabErrorCode>([
  'NOT_ADMIN',
  'SESSION_EXPIRED',
  'MODE_TRANSITION_NOT_ALLOWED',
  'UNDO_WINDOW_CLOSED',
  'FESTIVAL_NOT_READY',
  'NETWORK',
  'INTERNAL',
]);

/** Unknown codes read as INTERNAL (the "connection unstable" line). */
export const errorCodeOf = (code: string): ModeTabErrorCode =>
  KNOWN_ERRORS.has(code) ? (code as ModeTabErrorCode) : 'INTERNAL';

export function modeTabReducer(view: ModeTabView, event: ModeTabEvent): ModeTabView {
  switch (event.type) {
    case 'press':
      return view.phase === 'idle'
        ? { phase: 'pressing', action: event.action, pressedAt: event.at }
        : view;
    case 'release':
      if (view.phase !== 'pressing') return view;
      return event.at - view.pressedAt >= HOLD_MS
        ? { phase: 'countdown', action: view.action, countdownEndsAt: event.at + COUNTDOWN_MS }
        : { phase: 'idle', notice: 'holdLonger', noticeFor: view.action };
    case 'holdComplete':
      return view.phase === 'pressing'
        ? { phase: 'countdown', action: view.action, countdownEndsAt: event.at + COUNTDOWN_MS }
        : view;
    case 'cancel':
    case 'leave':
      return view.phase === 'pressing' || view.phase === 'countdown' ? IDLE : view;
    case 'countdownDone':
      return view.phase === 'countdown' ? { phase: 'requesting', action: view.action } : view;
    case 'succeeded':
      return view.phase === 'requesting' ? IDLE : view;
    case 'failed':
      return view.phase === 'requesting'
        ? { phase: 'failed', action: view.action, lastError: errorCodeOf(event.code) }
        : view;
    case 'reloaded':
      return view.phase === 'failed'
        ? { phase: 'idle', notice: view.lastError, noticeFor: view.action }
        : view;
    case 'clearNotice':
      return view.phase === 'idle' && view.notice !== null ? IDLE : view;
  }
}

/** Whole seconds left of the countdown (5, 4, ... 1). */
export function countdownSeconds(view: ModeTabView, nowMs: number): number | null {
  if (view.phase !== 'countdown') return null;
  return Math.max(1, Math.ceil((view.countdownEndsAt - nowMs) / 1000));
}

/**
 * The first moment of the day after the wedding in Korea (00:00 KST), the time from which
 * U3 accepts the Memory Garden without a Festival (U3 BR2.2, BR4.5).
 */
export function dayAfterWeddingMs(weddingDate: string): number | null {
  const start = Date.parse(`${weddingDate}T00:00:00+09:00`);
  return Number.isFinite(start) ? start + 24 * 60 * 60 * 1000 : null;
}

export interface MemoryCondition {
  readonly mode: Mode;
  readonly festivalEndedAt: string | null;
  readonly weddingDate: string;
  /** Server time, ms. */
  readonly nowMs: number;
}

/** The Memory button may be pressed: mode normal, and the Festival ended or the wedding day is over. */
export function memoryAllowed(condition: MemoryCondition): boolean {
  if (condition.mode !== 'normal') return false;
  if (condition.festivalEndedAt !== null) return true;
  const after = dayAfterWeddingMs(condition.weddingDate);
  return after !== null && condition.nowMs >= after;
}

/** Undo time left by the server's clock (BR4.4); 0 once it is over. */
export function undoRemainingMs(undoableUntil: string | null, serverNowMs: number): number {
  if (undoableUntil === null) return 0;
  const until = Date.parse(undoableUntil);
  return Number.isFinite(until) ? Math.max(0, until - serverNowMs) : 0;
}

/** "0:48" for 48 s left (rounded up, so it never shows 0:00 while undo still works). */
export function formatRemaining(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
