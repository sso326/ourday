/**
 * "지운 기록": most recent first. Request date ("—" when empty), deletion
 * date, a "7일 넘김" chip, a "건너뛴 단계 있음" chip when some steps were not
 * registered and did not run (BR4.2), and "다시 시도" for a record that did not
 * finish. No nickname is ever shown (BR4.6).
 */
import { useCallback, useEffect, useState } from 'react';
import type { AdminApiClient } from '@contracts/admin-console-slots';
import { koreanDate } from '../../domain/requested-on';
import { adminRequests, stepsSkippedOf, type DeletionRecordView } from '../admin-api';
import { COPY } from '../copy';

export interface DeletionHistoryProps {
  readonly api: AdminApiClient;
  /** Changes when the list should be read again. */
  readonly reloadKey: number;
  /** A retried deletion finished or moved on: the guest list may have changed. */
  onChanged(): void;
}

type State =
  | { readonly kind: 'loading' }
  | { readonly kind: 'error' }
  | { readonly kind: 'ready'; readonly records: readonly DeletionRecordView[] };

export function DeletionHistory({ api, reloadKey, onChanged }: DeletionHistoryProps) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [retrying, setRetrying] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    const result = await adminRequests.listDeletions(api);
    setState(result.ok ? { kind: 'ready', records: result.value.records } : { kind: 'error' });
  }, [api]);

  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  async function retry(record: DeletionRecordView) {
    if (retrying !== null || record.subjectGuestId === null) return;
    setRetrying(record.deletionId);
    // The server resumes the same record from the step that failed (BR4.3).
    await adminRequests.deleteGuest(api, record.subjectGuestId, record.requestedOn);
    setRetrying(null);
    onChanged();
    await load();
  }

  return (
    <section
      className="admin-history"
      aria-labelledby="admin-history-title"
      data-testid="deletion-history"
    >
      <h2 id="admin-history-title" className="admin-section-title">
        {COPY.history.title}
      </h2>
      {state.kind === 'loading' && <p className="admin-muted">{COPY.loading}</p>}
      {state.kind === 'error' && (
        <p className="admin-form-error" role="alert" data-testid="history-error">
          {COPY.history.error}{' '}
          <button
            type="button"
            className="admin-link-button"
            onClick={() => void load()}
            data-testid="history-reload"
          >
            {COPY.guests.reload}
          </button>
        </p>
      )}
      {state.kind === 'ready' && state.records.length === 0 && (
        <p className="admin-muted" data-testid="history-empty">
          {COPY.history.empty}
        </p>
      )}
      {state.kind === 'ready' && state.records.length > 0 && (
        <ul className="admin-history-list">
          {state.records.map((record) => (
            <li key={record.deletionId} className="admin-history-row" data-testid="history-row">
              <span>
                {COPY.history.requestedOn}{' '}
                <strong data-testid="history-requested-on">
                  {record.requestedOn ?? COPY.history.none}
                </strong>
              </span>
              <span>
                {COPY.history.completedOn}{' '}
                <strong data-testid="history-completed-on">
                  {record.completedAt
                    ? koreanDate(new Date(record.completedAt))
                    : COPY.history.notFinished}
                </strong>
              </span>
              {record.overSevenDays && (
                <span className="admin-chip admin-chip-warning" data-testid="history-late">
                  {COPY.history.overSevenDays}
                </span>
              )}
              {stepsSkippedOf(record).length > 0 && (
                <span className="admin-chip admin-chip-warning" data-testid="history-skipped">
                  {COPY.history.skipped}
                </span>
              )}
              {record.completedAt === null && record.subjectGuestId !== null && (
                <button
                  type="button"
                  className="admin-button admin-button-quiet"
                  onClick={() => void retry(record)}
                  disabled={retrying !== null}
                  data-testid="history-retry"
                >
                  {COPY.history.retry}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
