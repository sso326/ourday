/**
 * The admin "모드" tab (A6; frontend-components ModeTab; rules.md BR4.1 to BR4.8).
 *
 * - Top: "큰 화면 열기" (new window), the mode chip, guests in the garden, the venue link.
 * - Normal: what the Festival changes, [길게 눌러 Festival 시작] (blocked with the missing
 *   picture ids when production is not ready), [길게 눌러 Memory Garden으로 바꾸기] (open
 *   only when U3 would accept it, with the warning above it).
 * - Festival: [되돌리기 0:48] until undoableUntil by the server's clock, and the smaller
 *   [길게 눌러 Festival 끝내기]; ending never depends on the readiness (BR4.8).
 * - Memory Garden: the note, no buttons.
 * - Every change: hold 2 s, then 5 s to cancel (the biggest button), then one request.
 *   Leaving the tab or hiding the page cancels. After a request the state is read again;
 *   a failure shows one line under the buttons (BR4.6). The state is also read every 10 s
 *   while the page is visible (BR4.7).
 * No pixel pictures (C5 BR5.5).
 */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { FINALE_MS } from '@contracts/garden-realtime';
import type { AdminTabProps } from '@contracts/admin-console-slots';
import type { Result } from '@contracts/common';
import {
  COUNTDOWN_MS,
  EARLY_RELEASE_NOTE_MS,
  HOLD_MS,
  MODE_TAB_REFRESH_MS,
} from '../../domain/festival-limits';
import {
  countdownSeconds,
  formatRemaining,
  IDLE,
  memoryAllowed,
  modeTabReducer,
  undoRemainingMs,
  type ModeAction,
  type ModeTabNotice,
} from '../../domain/mode-tab-state';
import { isPreview } from '../rehearsal';
import { COPY } from '../copy';
import { browserTimers, type FestivalTimers } from '../timers';
import {
  createFestivalAdminApi,
  type FestivalAdminApi,
  type FestivalStatus,
  type ModeSummary,
} from './festival-admin-api';
import { HoldToConfirmButton } from './HoldToConfirmButton';

interface Loaded {
  readonly summary: ModeSummary;
  readonly status: FestivalStatus;
  /** Server time minus this device's time, ms (undo is counted by the server's clock). */
  readonly offsetMs: number;
}

const HOLD_LABEL: Readonly<Record<ModeAction, string>> = {
  startFestival: COPY.admin.holdStart,
  endFestival: COPY.admin.holdEnd,
  toMemory: COPY.admin.holdMemory,
};

function noticeText(notice: ModeTabNotice, action: ModeAction | undefined): string | null {
  switch (notice) {
    case null:
    case 'NOT_ADMIN':
    case 'SESSION_EXPIRED':
      return null;
    case 'holdLonger':
      return COPY.admin.holdLonger;
    case 'MODE_TRANSITION_NOT_ALLOWED':
      return action === 'toMemory'
        ? COPY.admin.errors.memoryRefused
        : COPY.admin.errors.MODE_TRANSITION_NOT_ALLOWED;
    case 'FESTIVAL_NOT_READY':
      return COPY.admin.errors.FESTIVAL_NOT_READY;
    case 'UNDO_WINDOW_CLOSED':
      return COPY.admin.errors.UNDO_WINDOW_CLOSED;
    case 'NETWORK':
    case 'INTERNAL':
      return COPY.admin.errors.NETWORK;
  }
}

function send(api: FestivalAdminApi, action: ModeAction): Promise<Result<unknown>> {
  if (action === 'startFestival') return api.start();
  return api.changeMode(action === 'endFestival' ? 'normal' : 'memory');
}

function venueText(status: FestivalStatus, nowMs: number): string {
  if (status.venue.connected) return COPY.admin.venueConnected;
  if (status.venue.lastSeenAt === null) return COPY.admin.venueNeverOpened;
  const minutes = Math.max(0, Math.floor((nowMs - Date.parse(status.venue.lastSeenAt)) / 60_000));
  return COPY.admin.venueDropped(minutes);
}

export function createModeTab(options: { timers?: FestivalTimers } = {}) {
  const timers = options.timers ?? browserTimers;

  return function ModeTab({ api }: AdminTabProps) {
    const client = useMemo(() => createFestivalAdminApi(api), [api]);
    const [data, setData] = useState<Loaded | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [view, dispatch] = useReducer(modeTabReducer, IDLE);
    const [undoNotice, setUndoNotice] = useState<string | null>(null);
    const [cue, setCue] = useState<'idle' | 'sending' | 'playing' | 'failed'>('idle');
    useEffect(() => {
      if (cue === 'playing') return timers.schedule(() => setCue('idle'), FINALE_MS);
      return undefined;
    }, [cue]);
    async function playFinale() {
      setCue('sending');
      const result = await api.request('POST', '/festival/finale');
      if (mounted.current) setCue(result.ok ? 'playing' : 'failed');
    }
    const [undoing, setUndoing] = useState(false);
    const [, setTick] = useState(0);
    const viewRef = useRef(view);
    viewRef.current = view;
    const mounted = useRef(true);
    const cancels = useRef<{
      hold?: (() => void) | undefined;
      countdown?: (() => void) | undefined;
      note?: (() => void) | undefined;
    }>({});
    // The countdown starts after a 2 s hold: its cancel button takes the focus once.
    const focusOnce = useCallback((el: HTMLButtonElement | null) => el?.focus(), []);

    const load = useCallback(async () => {
      const [summary, status] = await Promise.all([client.summary(), client.status()]);
      if (!mounted.current) return;
      if (summary.ok && status.ok) {
        setData({
          summary: summary.value,
          status: status.value,
          offsetMs: Date.parse(status.value.serverTime) - timers.now(),
        });
        setLoadFailed(false);
      } else {
        setLoadFailed(true);
      }
    }, [client]);

    // First read, the 10-second re-read while visible, and cancel on leaving (BR4.3, BR4.7).
    useEffect(() => {
      mounted.current = true;
      void load();
      let cancelRefresh: (() => void) | null = null;
      const refresh = () => {
        cancelRefresh = timers.schedule(() => {
          if (typeof document === 'undefined' || document.visibilityState !== 'hidden') void load();
          refresh();
        }, MODE_TAB_REFRESH_MS);
      };
      refresh();
      const onVisibility = () => {
        if (document.visibilityState === 'hidden') {
          cancels.current.hold?.();
          cancels.current.countdown?.();
          dispatch({ type: 'leave' });
        }
      };
      document.addEventListener('visibilitychange', onVisibility);
      const held = cancels.current;
      return () => {
        mounted.current = false;
        cancelRefresh?.();
        held.hold?.();
        held.countdown?.();
        held.note?.();
        document.removeEventListener('visibilitychange', onVisibility);
      };
    }, [load]);

    // A one-second tick while something counts down (the countdown, the undo minute).
    const undoLeft = data
      ? undoRemainingMs(data.summary.undoableUntil, timers.now() + data.offsetMs)
      : 0;
    const ticking = view.phase === 'countdown' || undoLeft > 0;
    useEffect(() => {
      if (!ticking) return;
      return timers.schedule(() => setTick((n) => n + 1), 1_000);
    });

    const request = useCallback(
      async (action: ModeAction) => {
        const answer = await send(client, action);
        if (!mounted.current) return;
        if (answer.ok) dispatch({ type: 'succeeded' });
        else dispatch({ type: 'failed', code: answer.error.code });
        await load();
        if (mounted.current) dispatch({ type: 'reloaded' });
      },
      [client, load],
    );

    const press = (action: ModeAction) => {
      if (viewRef.current.phase !== 'idle') return;
      cancels.current.note?.();
      setUndoNotice(null);
      dispatch({ type: 'press', action, at: timers.now() });
      cancels.current.hold = timers.schedule(() => {
        cancels.current.hold = undefined;
        const at = timers.now();
        dispatch({ type: 'holdComplete', at });
        cancels.current.countdown = timers.schedule(() => {
          cancels.current.countdown = undefined;
          dispatch({ type: 'countdownDone' });
          void request(action);
        }, COUNTDOWN_MS);
      }, HOLD_MS);
    };

    const release = () => {
      if (viewRef.current.phase !== 'pressing') return;
      cancels.current.hold?.();
      cancels.current.hold = undefined;
      dispatch({ type: 'release', at: timers.now() });
      cancels.current.note = timers.schedule(
        () => dispatch({ type: 'clearNotice' }),
        EARLY_RELEASE_NOTE_MS,
      );
    };

    const cancelCountdown = () => {
      cancels.current.countdown?.();
      cancels.current.countdown = undefined;
      dispatch({ type: 'cancel' });
    };

    const undo = async () => {
      setUndoing(true);
      setUndoNotice(null);
      const answer = await client.undo();
      if (!mounted.current) return;
      setUndoing(false);
      if (!answer.ok) {
        setUndoNotice(
          answer.error.code === 'UNDO_WINDOW_CLOSED'
            ? COPY.admin.errors.UNDO_WINDOW_CLOSED
            : COPY.admin.errors.NETWORK,
        );
      }
      await load();
    };

    if (data === null) {
      return (
        <section className="u6-mode" aria-labelledby="u6-mode-title">
          <h2 id="u6-mode-title" className="admin-section-title">
            {COPY.admin.tab}
          </h2>
          {loadFailed ? (
            <>
              <p className="admin-form-error" role="alert">
                {COPY.admin.errors.NETWORK}
              </p>
              <button type="button" className="admin-button admin-button-quiet" onClick={load}>
                {COPY.admin.reload}
              </button>
            </>
          ) : (
            <p className="admin-notice">{COPY.admin.loading}</p>
          )}
        </section>
      );
    }

    const { summary, status } = data;
    const serverNow = timers.now() + data.offsetMs;
    const busy = view.phase !== 'idle' || cue === 'sending' || cue === 'playing';
    const active: ModeAction | null =
      view.phase === 'idle' ? null : (view as { action: ModeAction }).action;
    const notice = view.phase === 'idle' ? noticeText(view.notice, view.noticeFor) : null;
    const canMemory = memoryAllowed({
      mode: summary.mode,
      festivalEndedAt: status.festivalEndedAt,
      weddingDate: status.weddingDate,
      nowMs: serverNow,
    });
    const startBlocked = !status.readiness.startAllowed;

    const chip =
      summary.mode === 'festival'
        ? { text: COPY.admin.modeFestival, kind: 'festival' }
        : summary.mode === 'memory'
          ? { text: COPY.admin.modeMemory, kind: 'memory' }
          : {
              text:
                status.festivalEndedAt === null
                  ? COPY.admin.modeNormal
                  : COPY.admin.modeNormalEnded,
              kind: 'normal',
            };

    const hold = (
      action: ModeAction,
      testId: string,
      extra: { disabled?: boolean; secondary?: boolean; describedBy?: string } = {},
    ) => (
      <HoldToConfirmButton
        label={HOLD_LABEL[action]}
        testId={testId}
        disabled={(extra.disabled ?? false) || (busy && active !== action)}
        holding={view.phase === 'pressing' && active === action}
        {...(extra.secondary ? { secondary: true } : {})}
        {...(extra.describedBy ? { describedBy: extra.describedBy } : {})}
        onPress={() => press(action)}
        onRelease={release}
      />
    );

    return (
      <section className="u6-mode" aria-labelledby="u6-mode-title">
        <div className="u6-mode-head">
          <h2 id="u6-mode-title" className="admin-section-title">
            {COPY.admin.tab}
          </h2>
          <a className="u6-mode-venue-link" href="/admin/venue" target="_blank" rel="noopener">
            {COPY.admin.openVenue}
          </a>
        </div>

        <div className="admin-card u6-mode-card">
          <p className="u6-mode-line">
            <span className={`admin-chip admin-chip-${chip.kind}`} data-testid="mode-chip">
              {chip.text}
            </span>
          </p>
          {summary.guestsPresent !== null && (
            <p className="u6-mode-line" data-testid="guests-present">
              {COPY.admin.guestsPresent(summary.guestsPresent)}
            </p>
          )}
          <p className="u6-mode-line" data-testid="venue-link">
            {venueText(status, serverNow)}
          </p>
        </div>

        <div className="admin-card u6-mode-card" aria-label="결혼식 진행 단계">
          <h3 className="admin-card-title">결혼식 진행 단계</h3>
          {isPreview(window.location.hostname) && (
            <div className="u6-rehearse-link">
              <a
                className="u6-mode-venue-link"
                href="/admin/venue?rehearsal=1"
                target="_blank"
                rel="noopener"
              >
                리허설 열기
              </a>
              <span>새 창에서만 재생돼요. 정원 기록과 실제 모드는 그대로예요.</span>
            </div>
          )}
          <ol className="u6-mode-timeline">
            {[
              ['식 전', '하객 입장 · 꽃과 사진으로 정원 꾸미기'],
              ['예식 중', '매화 개화 · 하객 축하 액자 · 예식장 큰 화면'],
              ['예식 종료', '감사 인사 · 활짝 핀 정원 · 사진 추가 가능'],
              ['추억 정원', '관리자 전환 · 기록 보존 및 읽기 전용'],
            ].map(([title, detail], index) => {
              const current =
                summary.mode === 'memory'
                  ? 3
                  : summary.mode === 'festival'
                    ? 1
                    : status.festivalEndedAt
                      ? 2
                      : 0;
              return (
                <li key={title} aria-current={current === index ? 'step' : undefined}>
                  <strong>{title}</strong>
                  <span>{detail}</span>
                </li>
              );
            })}
          </ol>
        </div>

        {summary.mode === 'normal' && status.festivalEndedAt && (
          <section className="admin-card u6-mode-card">
            <h3 className="admin-card-title">행진 엔딩</h3>
            <p>
              행진이 끝나면 눌러 주세요. 20초 동안 웨딩정원에서 하트를 보내고 큰 화면에서 함께 볼 수
              있어요.
            </p>
            {!status.venue.connected && (
              <p className="admin-warning">큰 화면 연결을 확인해 주세요.</p>
            )}
            <button
              className="admin-button admin-button-primary"
              type="button"
              disabled={busy || undoing || !status.venue.connected}
              onClick={playFinale}
            >
              {cue === 'playing'
                ? '행진 엔딩 재생 중'
                : cue === 'sending'
                  ? '시작하는 중…'
                  : '행진 엔딩 시작'}
            </button>
            {cue === 'failed' && (
              <p role="alert">이미 재생 중이거나 시작할 수 없어요. 정원 상태를 확인해 주세요.</p>
            )}
          </section>
        )}
        {summary.mode === 'memory' && (
          <p className="admin-notice" data-testid="memory-note">
            {COPY.admin.memoryNote}
          </p>
        )}

        {summary.mode === 'normal' && (
          <div className="admin-card u6-mode-card">
            <h3 className="admin-card-title">{COPY.admin.previewTitle}</h3>
            <ul className="u6-mode-preview">
              <li>{COPY.admin.previewGuest}</li>
              <li>{COPY.admin.previewVenue}</li>
            </ul>
          </div>
        )}

        {undoLeft > 0 && summary.mode !== 'memory' && (
          <button
            type="button"
            className="admin-button admin-button-quiet u6-undo"
            data-testid="undo"
            disabled={undoing || busy}
            onClick={() => void undo()}
          >
            {COPY.admin.undo(formatRemaining(undoLeft))}
          </button>
        )}
        {undoNotice && (
          <p className="admin-form-error" role="alert" data-testid="undo-notice">
            {undoNotice}
          </p>
        )}

        {summary.mode === 'normal' && (
          <div className="u6-mode-actions">
            {hold('startFestival', 'hold-start', {
              disabled: startBlocked,
              ...(startBlocked ? { describedBy: 'u6-not-ready' } : {}),
            })}
            {startBlocked && (
              <p id="u6-not-ready" className="admin-warning" data-testid="not-ready">
                {COPY.admin.notReady(status.readiness.missingAssets)}
              </p>
            )}
            {canMemory ? (
              <p id="u6-memory-help" className="admin-warning" data-testid="memory-warning">
                {COPY.admin.memoryWarning}
              </p>
            ) : (
              <p id="u6-memory-help" className="u6-mode-muted" data-testid="memory-blocked">
                {COPY.admin.memoryBlocked}
              </p>
            )}
            {hold('toMemory', 'hold-memory', {
              disabled: !canMemory,
              describedBy: 'u6-memory-help',
            })}
          </div>
        )}

        {summary.mode === 'festival' && (
          <div className="u6-mode-actions">
            {hold('endFestival', 'hold-end', { secondary: true })}
          </div>
        )}

        {view.phase === 'countdown' && (
          <div className="admin-card u6-countdown" data-testid="countdown" role="status">
            <p className="u6-countdown-text">
              {COPY.admin.countdown[view.action](countdownSeconds(view, timers.now()) ?? 5)}
            </p>
            <button
              type="button"
              className="admin-button admin-button-primary u6-countdown-cancel"
              data-testid="cancel-countdown"
              onClick={cancelCountdown}
              ref={focusOnce}
            >
              {COPY.admin.cancel}
            </button>
          </div>
        )}
        {(view.phase === 'requesting' || view.phase === 'failed') && (
          <p className="admin-notice" role="status" data-testid="requesting">
            {COPY.admin.requesting}
          </p>
        )}
        {notice && (
          <p
            className={
              view.phase === 'idle' && view.notice === 'holdLonger'
                ? 'admin-notice'
                : 'admin-form-error'
            }
            role="alert"
            data-testid="mode-notice"
          >
            {notice}
          </p>
        )}
      </section>
    );
  };
}

export const ModeTab = createModeTab();
