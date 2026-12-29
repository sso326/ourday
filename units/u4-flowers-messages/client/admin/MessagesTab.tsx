/**
 * A2 messages tab (C5 adminTab `messages`, W5). Reads every message, newest first
 * (BR4.5); "숨긴 것만" filters on screen. A row shows the nickname, the start of the
 * message on one line, when it was written and a "숨김" chip; pressing it shows the
 * whole message. Text goes in as text nodes only (BR3.5).
 *
 * "숨기기" hides at once, no confirm (BR4.2), and shows "숨겼어요 [되돌리기]" for
 * 5 s; 되돌리기 and "다시 보이기" show the message again (BR4.3). A failure keeps
 * the row as it was. NOT_ADMIN / SESSION_EXPIRED reach the U3 shell through the
 * C5 api client, which shows the login screen; this tab then only stops.
 * FLOWERS_UNAVAILABLE (the flower feature is off, BR1.6) shows "지금은 메시지를
 * 불러올 수 없어요" with the reload button.
 * Admin rules: no pixel art (C5 BR5.5).
 */
import { useCallback, useEffect, useState } from 'react';
import type { AdminApiClient, AdminTabProps } from '@contracts/admin-console-slots';
import type { Result } from '@contracts/common';
import { COPY } from '../copy';
import { saveMessageCsv } from './export-messages';
import { UndoToast } from './UndoToast';

/** One message as GET /admin/api/messages sends it (moderation-service AdminMessageItem). */
export interface AdminMessage {
  readonly messageId: string;
  readonly flowerId: string;
  readonly nickname: string;
  readonly text: string;
  readonly hidden: boolean;
  readonly hiddenAt: string | null;
  readonly updatedAt: string;
}

export const messageRequests = {
  list: (api: AdminApiClient) => api.request<{ messages: AdminMessage[] }>('GET', '/messages'),
  hide: (api: AdminApiClient, messageId: string) =>
    api.request<{ messageId: string; hidden: boolean }>(
      'POST',
      `/messages/${encodeURIComponent(messageId)}/hide`,
    ),
  show: (api: AdminApiClient, messageId: string) =>
    api.request<{ messageId: string; hidden: boolean }>(
      'POST',
      `/messages/${encodeURIComponent(messageId)}/show`,
    ),
};

const SESSION_ENDED = new Set(['NOT_ADMIN', 'SESSION_EXPIRED']);
const sessionEnded = (result: Result<unknown>) =>
  !result.ok && SESSION_ENDED.has(result.error.code);
/** The flower feature is off until the server starts again (BR1.6). */
const flowersOff = (result: Result<unknown>) =>
  !result.ok && result.error.code === 'FLOWERS_UNAVAILABLE';

const timeFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** "1. 5. 12:30" style, Korea time; empty when the time cannot be read. */
export function writtenAt(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : timeFormat.format(date);
}

type ListState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'error' }
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'stopped' }
  | { readonly kind: 'ready'; readonly messages: readonly AdminMessage[] };

export interface MessagesTabProps extends AdminTabProps {
  /** How long the undo toast stays; tests shorten it. */
  readonly undoMs?: number;
}

export function MessagesTab({ api, undoMs }: MessagesTabProps) {
  const [state, setState] = useState<ListState>({ kind: 'loading' });
  const [exporting, setExporting] = useState(false);
  const [hiddenOnly, setHiddenOnly] = useState(false);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [undoFor, setUndoFor] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    const result = await messageRequests.list(api);
    if (result.ok) setState({ kind: 'ready', messages: result.value.messages });
    else if (sessionEnded(result)) setState({ kind: 'stopped' });
    else setState({ kind: flowersOff(result) ? 'unavailable' : 'error' });
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  const setHidden = (messageId: string, hidden: boolean) =>
    setState((current) =>
      current.kind === 'ready'
        ? {
            kind: 'ready',
            messages: current.messages.map((m) =>
              m.messageId === messageId
                ? { ...m, hidden, hiddenAt: hidden ? new Date().toISOString() : null }
                : m,
            ),
          }
        : current,
    );

  const toggleIn = (set: ReadonlySet<string>, id: string, on: boolean) => {
    const next = new Set(set);
    if (on) next.add(id);
    else next.delete(id);
    return next;
  };

  async function change(messageId: string, hide: boolean) {
    if (busy.has(messageId)) return;
    setBusy((b) => toggleIn(b, messageId, true));
    setFailure(null);
    const result = hide
      ? await messageRequests.hide(api, messageId)
      : await messageRequests.show(api, messageId);
    setBusy((b) => toggleIn(b, messageId, false));
    if (result.ok) {
      setHidden(messageId, result.value.hidden);
      setUndoFor(result.value.hidden ? messageId : null);
      return;
    }
    if (sessionEnded(result)) {
      setUndoFor(null);
      setState({ kind: 'stopped' });
      return;
    }
    if (flowersOff(result)) setFailure(COPY.admin.unavailable);
    else setFailure(hide ? COPY.admin.hideFailed : COPY.admin.showFailed);
  }

  async function downloadMessages() {
    if (exporting || busy.size) return;
    setExporting(true);
    setFailure(null);
    try {
      // Fetch the newest moderation state under the existing admin session.
      const result = await messageRequests.list(api);
      if (sessionEnded(result)) return setState({ kind: 'stopped' });
      if (!result.ok) return setFailure('메시지를 다운로드하지 못했어요. 다시 시도해 주세요.');
      setState({ kind: 'ready', messages: result.value.messages });
      saveMessageCsv(result.value.messages);
    } catch {
      setFailure('메시지를 다운로드하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setExporting(false);
    }
  }

  const closeUndo = useCallback(() => setUndoFor(null), []);

  let body;
  if (state.kind === 'loading') {
    body = (
      <p className="admin-muted" data-testid="messages-loading">
        {COPY.admin.loading}
      </p>
    );
  } else if (state.kind === 'stopped') {
    body = null; // the shell shows the login screen
  } else if (state.kind === 'error' || state.kind === 'unavailable') {
    const off = state.kind === 'unavailable';
    body = (
      <p
        className="admin-form-error"
        role="alert"
        data-testid={off ? 'messages-unavailable' : 'messages-error'}
      >
        {off ? COPY.admin.unavailable : COPY.admin.loadFailed}{' '}
        <button
          type="button"
          className="admin-link-button"
          onClick={() => void load()}
          data-testid="messages-reload"
        >
          {COPY.admin.retry}
        </button>
      </p>
    );
  } else {
    const shown = hiddenOnly ? state.messages.filter((m) => m.hidden) : state.messages;
    body =
      shown.length === 0 ? (
        <p className="admin-muted" data-testid="messages-empty">
          {hiddenOnly ? COPY.admin.emptyHidden : COPY.admin.empty}
        </p>
      ) : (
        <ul className="admin-list" data-testid="messages-list">
          {shown.map((message) => (
            <MessageRow
              key={message.messageId}
              message={message}
              expanded={expanded.has(message.messageId)}
              busy={busy.has(message.messageId)}
              onToggle={() =>
                setExpanded((e) => toggleIn(e, message.messageId, !e.has(message.messageId)))
              }
              onHide={() => void change(message.messageId, true)}
              onShow={() => void change(message.messageId, false)}
            />
          ))}
        </ul>
      );
  }

  return (
    <div className="admin-tab-panel" data-testid="messages-tab">
      {state.kind === 'ready' && (
        <div className="u4-admin-filter" role="group" aria-label={COPY.admin.tab}>
          <button
            type="button"
            className="admin-button admin-button-quiet"
            aria-pressed={!hiddenOnly}
            onClick={() => setHiddenOnly(false)}
            data-testid="messages-filter-all"
          >
            {COPY.admin.all}
          </button>
          <button
            type="button"
            className="admin-button admin-button-quiet"
            aria-pressed={hiddenOnly}
            onClick={() => setHiddenOnly(true)}
            data-testid="messages-filter-hidden"
          >
            {COPY.admin.hiddenOnly}
          </button>
          <button
            type="button"
            className="admin-button admin-button-quiet"
            disabled={
              exporting || busy.size > 0 || !state.messages.some((message) => !message.hidden)
            }
            onClick={() => void downloadMessages()}
            data-testid="messages-export"
          >
            {exporting ? '다운로드 준비 중…' : '공개 메시지 CSV 다운로드'}
          </button>
        </div>
      )}
      {failure && (
        <p className="admin-form-error" role="alert" data-testid="messages-failure">
          {failure}
        </p>
      )}
      {body}
      {undoFor !== null && (
        <UndoToast
          key={undoFor}
          busy={busy.has(undoFor)}
          onUndo={() => void change(undoFor, false)}
          onTimeout={closeUndo}
          {...(undoMs !== undefined ? { durationMs: undoMs } : {})}
        />
      )}
    </div>
  );
}

interface MessageRowProps {
  readonly message: AdminMessage;
  readonly expanded: boolean;
  readonly busy: boolean;
  onToggle(): void;
  onHide(): void;
  onShow(): void;
}

function MessageRow({ message, expanded, busy, onToggle, onHide, onShow }: MessageRowProps) {
  const id = message.messageId;
  return (
    <li className="admin-list-row u4-admin-row" data-testid={`message-row-${id}`}>
      <button
        type="button"
        className="u4-admin-row-main"
        aria-expanded={expanded}
        onClick={onToggle}
        data-testid={`message-row-toggle-${id}`}
      >
        <span className="admin-list-name" data-testid="message-nickname">
          {message.nickname}
        </span>
        {message.hidden && (
          <span className="admin-chip admin-chip-warning" data-testid="message-hidden-chip">
            {COPY.admin.hiddenChip}
          </span>
        )}
        <span
          className={expanded ? 'u4-admin-text u4-admin-text--full' : 'u4-admin-text'}
          data-testid="message-text"
        >
          {message.text}
        </span>
        <span className="admin-muted u4-admin-time" data-testid="message-time">
          {writtenAt(message.updatedAt)}
        </span>
      </button>
      {message.hidden ? (
        <button
          type="button"
          className="admin-button admin-button-quiet"
          onClick={onShow}
          disabled={busy}
          data-testid={`message-show-${id}`}
        >
          {COPY.admin.show}
        </button>
      ) : (
        <button
          type="button"
          className="admin-button admin-button-quiet"
          onClick={onHide}
          disabled={busy}
          data-testid={`message-hide-${id}`}
        >
          {COPY.admin.hide}
        </button>
      )}
    </li>
  );
}
