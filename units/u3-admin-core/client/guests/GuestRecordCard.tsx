/**
 * One guest's records and the delete button (A5). The request date may be
 * empty and cannot be after today in Korea time (BR4.5).
 */
import { useRef, useState } from 'react';
import type { AdminApiClient } from '@contracts/admin-console-slots';
import { koreanDate } from '../../domain/requested-on';
import type { GuestRow, RecordCountColumn } from '../admin-api';
import { COPY } from '../copy';
import { DeleteGuestDialog, type DeleteOutcome } from './DeleteGuestDialog';
import { formatCounts } from './record-counts';

export interface GuestRecordCardProps {
  readonly api: AdminApiClient;
  readonly guest: GuestRow;
  readonly columns: readonly RecordCountColumn[];
  readonly now?: () => Date;
  onClose(): void;
  /** 'futureDate' is handled here; the rest go to the tab with the skipped step ids. */
  onOutcome(outcome: Exclude<DeleteOutcome, 'futureDate'>, stepsSkipped: readonly string[]): void;
}

export function GuestRecordCard(props: GuestRecordCardProps) {
  const now = props.now ?? (() => new Date());
  const [requestedOn, setRequestedOn] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dateError, setDateError] = useState(false);
  const dateRef = useRef<HTMLInputElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const counts = formatCounts(props.guest, props.columns);

  function done(outcome: DeleteOutcome, stepsSkipped: readonly string[]) {
    setDialogOpen(false);
    if (outcome === 'futureDate') {
      setDateError(true);
      // After the dialog unmounts.
      setTimeout(() => dateRef.current?.focus(), 0);
      return;
    }
    props.onOutcome(outcome, stepsSkipped);
  }

  return (
    <section
      className="admin-card admin-record-card"
      aria-labelledby="admin-record-title"
      data-testid="guest-card"
    >
      <h2 id="admin-record-title" className="admin-card-title">
        {COPY.card.title(props.guest.nickname)}
      </h2>
      {counts && (
        <p className="admin-muted" data-testid="card-counts">
          {counts}
        </p>
      )}

      <label className="admin-label" htmlFor="admin-requested-on">
        {COPY.card.requestedOn}
      </label>
      <input
        id="admin-requested-on"
        ref={dateRef}
        className="admin-input"
        type="date"
        max={koreanDate(now())}
        value={requestedOn}
        onChange={(event) => {
          setRequestedOn(event.currentTarget.value);
          setDateError(false);
        }}
        aria-invalid={dateError}
        aria-describedby={dateError ? 'admin-requested-on-error' : 'admin-requested-on-hint'}
        data-testid="requested-on-input"
      />
      {dateError ? (
        <p
          id="admin-requested-on-error"
          className="admin-field-error"
          role="alert"
          data-testid="requested-on-error"
        >
          <span aria-hidden="true">✕ </span>
          {COPY.dialog.futureDate}
        </p>
      ) : (
        <p id="admin-requested-on-hint" className="admin-muted">
          {COPY.card.requestedOnHint}
        </p>
      )}

      <div className="admin-card-actions">
        <button
          ref={deleteRef}
          type="button"
          className="admin-button admin-button-danger"
          onClick={() => setDialogOpen(true)}
          data-testid="delete-guest-button"
        >
          {COPY.card.delete}
        </button>
        <button
          type="button"
          className="admin-button admin-button-quiet"
          onClick={props.onClose}
          data-testid="card-close"
        >
          {COPY.card.close}
        </button>
      </div>
      <p className="admin-muted">{COPY.card.deleteNote}</p>

      {dialogOpen && (
        <DeleteGuestDialog
          api={props.api}
          guestId={props.guest.guestId}
          nickname={props.guest.nickname}
          requestedOn={requestedOn === '' ? null : requestedOn}
          now={now}
          onCancel={() => {
            setDialogOpen(false);
            setTimeout(() => deleteRef.current?.focus(), 0);
          }}
          onDone={done}
        />
      )}
    </section>
  );
}
