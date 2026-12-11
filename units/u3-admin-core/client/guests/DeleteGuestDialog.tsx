/**
 * Confirmation before deleting one guest's records (BR4.3-BR4.5, BR5.2).
 * First focus is "취소"; Esc and a click outside are the same as "취소".
 * While deleting both buttons are off and nothing is sent twice.
 * On success it hands up the steps the server skipped (BR4.2), so the tab can
 * say what was not deleted.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { AdminApiClient } from '@contracts/admin-console-slots';
import { isOverSevenDays } from '../../domain/requested-on';
import { adminRequests, stepsSkippedOf } from '../admin-api';
import { COPY } from '../copy';

export type DeleteOutcome = 'deleted' | 'notFound' | 'futureDate' | 'sessionEnded';

export interface DeleteGuestDialogProps {
  readonly api: AdminApiClient;
  readonly guestId: string;
  readonly nickname: string;
  readonly requestedOn: string | null;
  /** For the 7-day note; defaults to now. */
  readonly now?: () => Date;
  onCancel(): void;
  /** stepsSkipped: step ids the server did not run ([] unless outcome is 'deleted'). */
  onDone(outcome: DeleteOutcome, stepsSkipped: readonly string[]): void;
}

type Phase = 'confirm' | 'deleting' | 'stepFailed' | 'network';

export function DeleteGuestDialog(props: DeleteGuestDialogProps) {
  const [phase, setPhase] = useState<Phase>('confirm');
  const cancelRef = useRef<HTMLButtonElement>(null);
  const busy = phase === 'deleting';
  const late = isOverSevenDays(props.requestedOn, (props.now ?? (() => new Date()))());

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  async function confirm() {
    if (busy) return;
    setPhase('deleting');
    const result = await adminRequests.deleteGuest(props.api, props.guestId, props.requestedOn);
    if (result.ok) return props.onDone('deleted', stepsSkippedOf(result.value));
    const code = result.error.code;
    if (code === 'NOT_FOUND') return props.onDone('notFound', []);
    if (code === 'INVALID_INPUT') return props.onDone('futureDate', []);
    if (code === 'NOT_ADMIN' || code === 'SESSION_EXPIRED') return props.onDone('sessionEnded', []);
    setPhase(code === 'STEP_FAILED' ? 'stepFailed' : 'network');
  }

  function cancel() {
    if (!busy) props.onCancel();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      cancel();
    }
  }

  function onBackdrop(event: MouseEvent) {
    if (event.target === event.currentTarget) cancel();
  }

  return (
    <div className="admin-backdrop" onClick={onBackdrop} data-testid="delete-dialog-backdrop">
      <div
        className="admin-dialog admin-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="admin-delete-title"
        aria-describedby="admin-delete-body"
        onKeyDown={onKeyDown}
        data-testid="delete-dialog"
      >
        <h2 id="admin-delete-title" className="admin-dialog-title">
          {COPY.dialog.title(props.nickname)}
        </h2>
        <div id="admin-delete-body">
          <p>{COPY.dialog.what}</p>
          <p>{COPY.dialog.irreversible}</p>
          {late && (
            <p className="admin-warning" data-testid="over-seven-days">
              {COPY.dialog.overSevenDays}
            </p>
          )}
        </div>
        {phase === 'stepFailed' && (
          <p className="admin-form-error" role="alert" data-testid="delete-step-failed">
            {COPY.dialog.stepFailed}
          </p>
        )}
        {phase === 'network' && (
          <p className="admin-form-error" role="alert" data-testid="delete-network">
            {COPY.dialog.network}
          </p>
        )}
        {busy && (
          <p className="admin-muted" role="status" data-testid="delete-progress">
            {COPY.dialog.deleting}
          </p>
        )}
        <div className="admin-dialog-actions">
          <button
            ref={cancelRef}
            type="button"
            className="admin-button admin-button-quiet"
            onClick={cancel}
            disabled={busy}
            data-testid="delete-cancel"
          >
            {COPY.dialog.cancel}
          </button>
          <button
            type="button"
            className="admin-button admin-button-danger"
            onClick={() => void confirm()}
            disabled={busy}
            data-testid="delete-confirm"
          >
            {phase === 'stepFailed' || phase === 'network'
              ? COPY.dialog.retry
              : COPY.dialog.confirm}
          </button>
        </div>
      </div>
    </div>
  );
}
