/**
 * The 기록 보관 admin tab (rules.md BR4.2 to BR4.5; frontend-components RetentionTab). It reads
 * GET /retention and shows, by phase:
 * - before:  "2028-02-28부터 지울 수 있어요" and a blocked button;
 * - open:    "2028-03-06까지 지워야 해요 (n일 남음)" and 모두 지우기;
 * - overdue: a mark and words, never colour alone (open or failed after dueOn);
 * - running: "지우는 중이에요", read again every 3 s;
 * - failed:  the step it stopped at (or "멈췄어요" with no step) and 다시 실행;
 * - done:    the day it finished, and a warning naming skipped steps.
 * Reading stops when the session ended (NOT_ADMIN, SESSION_EXPIRED: the console handles it)
 * and when the tab goes away. Uses U3's admin classes and --ad-* tokens only.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AdminTabProps } from '@contracts/admin-console-slots';
import type { AppError } from '@contracts/common';
import { COPY, dateText, koreanDayOf, stepLabel } from './copy';
import { DeleteAllConfirm } from './DeleteAllConfirm';
import { createRetentionAdminApi, type BulkDeletionStatus } from './retention-admin-api';
import { browserTimers, type TabTimers } from './timers';

export const POLL_MS = 3_000;

export interface RetentionTabProps extends AdminTabProps {
  /** Tests pass hand-driven timers. */
  readonly timers?: TabTimers;
}

const sessionEnded = (error: AppError) =>
  error.code === 'NOT_ADMIN' || error.code === 'SESSION_EXPIRED';

export function RetentionTab({ api, timers = browserTimers }: RetentionTabProps) {
  const client = useRef(createRetentionAdminApi(api)).current;
  const [status, setStatus] = useState<BulkDeletionStatus | null>(null);
  const [readFailed, setReadFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [starting, setStarting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const alive = useRef(true);
  const stopped = useRef(false);
  const cancelPoll = useRef<(() => void) | null>(null);

  const read = useCallback(async () => {
    cancelPoll.current?.();
    cancelPoll.current = null;
    const answer = await client.status();
    if (!alive.current) return;
    if (!answer.ok) {
      if (sessionEnded(answer.error)) stopped.current = true;
      setReadFailed(true);
      return;
    }
    setReadFailed(false);
    setStatus(answer.value);
    if (answer.value.phase === 'running' && !stopped.current) {
      cancelPoll.current = timers.schedule(() => void read(), POLL_MS);
    }
  }, [client, timers]);

  useEffect(() => {
    alive.current = true;
    void read();
    return () => {
      alive.current = false;
      cancelPoll.current?.();
      cancelPoll.current = null;
    };
  }, [read]);

  async function start() {
    setStarting(true);
    setNotice(null);
    const answer = await client.deleteAll();
    if (!alive.current) return;
    setStarting(false);
    setConfirming(false);
    if (!answer.ok) {
      if (sessionEnded(answer.error)) {
        stopped.current = true;
        return;
      }
      setNotice(answer.error.code === 'RETENTION_NOT_REACHED' ? COPY.notReached : COPY.startError);
      void read();
      return;
    }
    setStatus(answer.value);
    if (answer.value.phase === 'running') {
      cancelPoll.current?.();
      cancelPoll.current = timers.schedule(() => void read(), POLL_MS);
    }
  }

  if (status === null) {
    return (
      <section className="admin-card u7-retention" aria-labelledby="u7-retention-title">
        <h2 className="admin-header-title" id="u7-retention-title">
          {COPY.title}
        </h2>
        {readFailed ? (
          <ReadError onRetry={() => void read()} />
        ) : (
          <p className="admin-muted" role="status">
            {COPY.loading}
          </p>
        )}
      </section>
    );
  }

  const canStart = status.phase === 'open' || status.phase === 'failed';
  return (
    <section className="admin-card u7-retention" aria-labelledby="u7-retention-title">
      <h2 className="admin-header-title" id="u7-retention-title">
        {COPY.title}
      </h2>
      <p className="admin-muted">{COPY.intro}</p>
      <PhaseLine status={status} />
      {status.overdue && (
        <p className="admin-warning u7-overdue" role="alert" data-testid="retention-overdue">
          <span className="u7-mark" aria-hidden="true">
            !
          </span>
          {COPY.overdue}
        </p>
      )}
      {status.warning && (
        <p className="admin-warning" data-testid="retention-skipped">
          <span className="u7-mark" aria-hidden="true">
            !
          </span>
          {COPY.skipped(status.stepsSkipped.map(stepLabel).join(', '))}
        </p>
      )}
      {readFailed && <ReadError onRetry={() => void read()} />}
      {notice !== null && (
        <p className="admin-notice" role="status" data-testid="retention-notice">
          {notice}
        </p>
      )}
      {(status.phase === 'before' || (canStart && !confirming)) && (
        <button
          type="button"
          className="admin-button admin-button-danger"
          data-testid="retention-start"
          disabled={status.phase === 'before'}
          aria-describedby="u7-retention-phase"
          onClick={() => setConfirming(true)}
        >
          {status.phase === 'failed' ? COPY.rerun : COPY.deleteAll}
        </button>
      )}
      {canStart && confirming && (
        <DeleteAllConfirm
          counts={status.counts}
          busy={starting}
          timers={timers}
          onConfirm={() => void start()}
          onCancel={() => setConfirming(false)}
        />
      )}
    </section>
  );
}

function PhaseLine({ status }: { status: BulkDeletionStatus }) {
  let text: string;
  switch (status.phase) {
    case 'before':
      text = COPY.before(status.requestedOn);
      break;
    case 'open':
      text = COPY.open(status.dueOn, status.daysLeft);
      break;
    case 'running':
      text = COPY.running;
      break;
    case 'failed':
      text = status.failedStep === null ? COPY.stopped : COPY.failed(stepLabel(status.failedStep));
      break;
    case 'done':
      text = COPY.done(dateText(koreanDayOf(status.completedAt ?? status.serverTime)));
      break;
  }
  return (
    <p
      className="u7-phase"
      id="u7-retention-phase"
      data-testid="retention-phase"
      data-phase={status.phase}
      role={status.phase === 'running' ? 'status' : undefined}
    >
      {text}
    </p>
  );
}

function ReadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="admin-notice" role="alert" data-testid="retention-read-error">
      <p className="u7-phase">{COPY.readError}</p>
      <button type="button" className="admin-button" onClick={onRetry}>
        {COPY.retryRead}
      </button>
    </div>
  );
}
