/**
 * The upload part of the guest photo sheet (functional-spec "사진 시트의 올리기 부분",
 * frontend-components UploadStatus, BR2.1, BR7.2, BR7.3). A pure state machine: the
 * screen sends events and draws the state; it holds no timers and makes no calls.
 *
 *   Closed      uploads paused: "지금은 사진을 받지 않습니다"
 *   Ready       before consent
 *   Consented   consent given; may carry a notice (why the last try did not go)
 *   Uploading   preparing (shrinking) or sending, with progress
 *   Done        "올렸어요..." then back to Ready (consent cleared: one consent per photo)
 *   Failed      network or retryable error; "다시 시도" resends the same uploadKey
 */
import type { OriginalCheck } from './photo-format';

export type UploadNotice =
  | 'TOO_LARGE'
  | 'INVALID_FORMAT'
  /** The browser could not read the picked HEIC photo. */
  | 'UNREADABLE'
  | 'RATE_LIMITED'
  /** Any other refusal that a retry would not fix. */
  | 'REFUSED';

export type UploadPanelState =
  | { readonly kind: 'closed' }
  | { readonly kind: 'ready' }
  | { readonly kind: 'consented'; readonly notice: UploadNotice | null }
  | {
      readonly kind: 'uploading';
      readonly uploadKey: string;
      readonly phase: 'preparing' | 'sending';
      readonly progress: number;
    }
  | { readonly kind: 'preview'; readonly uploadKey: string }
  | { readonly kind: 'done' }
  | { readonly kind: 'failed'; readonly uploadKey: string; readonly code: string };

export type UploadPanelEvent =
  | { readonly type: 'switch'; readonly open: boolean }
  | { readonly type: 'consent'; readonly given: boolean }
  /** A photo was picked; `check` is the original check, `uploadKey` the new key for it. */
  | { readonly type: 'picked'; readonly check: OriginalCheck; readonly uploadKey: string }
  /** The browser could not read the picked photo (HEIC it cannot decode). */
  | { readonly type: 'unreadable' }
  | { readonly type: 'prepared' }
  | { readonly type: 'discard' }
  | { readonly type: 'sending' }
  | { readonly type: 'progress'; readonly percent: number }
  | { readonly type: 'answered'; readonly outcome: UploadOutcome }
  | { readonly type: 'retry' }
  | { readonly type: 'doneShown' }
  /** The sheet was closed: consent is cleared (BR2.1). */
  | { readonly type: 'sheetClosed' };

/** How the screen treats a server answer or a network failure. */
export type UploadOutcome =
  | { readonly kind: 'saved' }
  | { readonly kind: 'retry'; readonly code: string }
  | { readonly kind: 'notice'; readonly notice: UploadNotice }
  | { readonly kind: 'closed' }
  /** MODE_CLOSED: Memory Garden began; the sheet closes. */
  | { readonly kind: 'modeClosed' };

/** Codes "다시 시도" can fix (frontend-components UploadStatus failed). */
const RETRY_CODES = new Set(['NETWORK', 'UPLOAD_BUSY', 'STORAGE_UNAVAILABLE', 'INTERNAL']);

/** Maps an error code (or NETWORK for a dropped connection) to what the screen does. */
export function classifyUploadError(code: string, retryable: boolean): UploadOutcome {
  if (code === 'UPLOADS_CLOSED') return { kind: 'closed' };
  if (code === 'MODE_CLOSED') return { kind: 'modeClosed' };
  if (code === 'RATE_LIMITED') return { kind: 'notice', notice: 'RATE_LIMITED' };
  if (code === 'TOO_LARGE') return { kind: 'notice', notice: 'TOO_LARGE' };
  if (code === 'INVALID_FORMAT') return { kind: 'notice', notice: 'INVALID_FORMAT' };
  if (RETRY_CODES.has(code) || retryable) return { kind: 'retry', code };
  return { kind: 'notice', notice: 'REFUSED' };
}

export function initialUploadPanel(uploadsOpen: boolean): UploadPanelState {
  return uploadsOpen ? { kind: 'ready' } : { kind: 'closed' };
}

const clampPercent = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function nextUploadPanel(
  state: UploadPanelState,
  event: UploadPanelEvent,
): UploadPanelState {
  if (event.type === 'switch') {
    // "어느 상태든 스위치가 꺼지면 Closed" (functional-spec text fallback).
    if (!event.open) return { kind: 'closed' };
    return state.kind === 'closed' ? { kind: 'ready' } : state;
  }
  if (event.type === 'sheetClosed') {
    return state.kind === 'closed' ? state : { kind: 'ready' };
  }
  switch (state.kind) {
    case 'closed':
      return state;
    case 'ready':
      return event.type === 'consent' && event.given ? { kind: 'consented', notice: null } : state;
    case 'consented':
      if (event.type === 'consent') return event.given ? state : { kind: 'ready' };
      if (event.type === 'picked') {
        if (!event.check.ok) return { kind: 'consented', notice: event.check.reason };
        return { kind: 'uploading', uploadKey: event.uploadKey, phase: 'preparing', progress: 0 };
      }
      return state;
    case 'uploading':
      if (event.type === 'unreadable') return { kind: 'consented', notice: 'UNREADABLE' };
      if (event.type === 'prepared' && state.phase === 'preparing') return { kind: 'preview', uploadKey: state.uploadKey };
      if (event.type === 'discard' && state.phase === 'preparing') return { kind: 'consented', notice: null };
      if (event.type === 'sending') return { ...state, phase: 'sending' };
      if (event.type === 'progress') return { ...state, progress: clampPercent(event.percent) };
      if (event.type === 'answered') return afterAnswer(state.uploadKey, event.outcome);
      return state;
    case 'preview':
      if (event.type === 'consent' && !event.given) return { kind: 'ready' };
      if (event.type === 'discard') return { kind: 'consented', notice: null };
      if (event.type === 'sending') return { kind: 'uploading', uploadKey: state.uploadKey, phase: 'sending', progress: 0 };
      if (event.type === 'picked') {
        if (!event.check.ok) return { kind: 'consented', notice: event.check.reason };
        return { kind: 'uploading', uploadKey: event.uploadKey, phase: 'preparing', progress: 0 };
      }
      return state;
    case 'failed':
      if (event.type === 'discard') return { kind: 'ready' };
      if (event.type === 'retry')
        return { kind: 'uploading', uploadKey: state.uploadKey, phase: 'sending', progress: 0 };
      return state;
    case 'done':
      return event.type === 'doneShown' ? { kind: 'ready' } : state;
  }
}

function afterAnswer(uploadKey: string, outcome: UploadOutcome): UploadPanelState {
  switch (outcome.kind) {
    case 'saved':
      return { kind: 'done' };
    case 'retry':
      return { kind: 'failed', uploadKey, code: outcome.code };
    case 'notice':
      return { kind: 'consented', notice: outcome.notice };
    case 'closed':
      return { kind: 'closed' };
    case 'modeClosed':
      return { kind: 'ready' };
  }
}

/** The picker can be pressed only after consent and while nothing is in flight (BR2.1). */
export function canPick(state: UploadPanelState): boolean {
  return state.kind === 'consented' || state.kind === 'preview';
}
