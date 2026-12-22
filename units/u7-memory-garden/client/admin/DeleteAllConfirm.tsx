/**
 * The delete-all confirm (rules.md BR4.3; frontend-components DeleteAllConfirm): the counts
 * ("하객 n명, 꽃 n송이, 사진 n장을 모두 지워요. 되돌릴 수 없어요"), or "수를 확인하지 못했어요"
 * when they could not be read (it can still run). It runs only after a 2 s hold; letting go
 * early cancels and says to hold longer.
 */
import { useEffect, useRef, useState } from 'react';
import type { DeletionCounts } from '../../domain/bulk-deletion-status';
import { COPY } from './copy';
import { HoldToConfirmButton } from './HoldToConfirmButton';
import type { TabTimers } from './timers';

export const HOLD_MS = 2_000;

export interface DeleteAllConfirmProps {
  readonly counts: DeletionCounts | null;
  readonly busy: boolean;
  readonly timers: TabTimers;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

export function DeleteAllConfirm({
  counts,
  busy,
  timers,
  onConfirm,
  onCancel,
}: DeleteAllConfirmProps) {
  const [holding, setHolding] = useState(false);
  const [tooShort, setTooShort] = useState(false);
  const cancelHold = useRef<(() => void) | null>(null);

  useEffect(() => () => cancelHold.current?.(), []);

  function press() {
    if (busy || cancelHold.current) return;
    setTooShort(false);
    setHolding(true);
    cancelHold.current = timers.schedule(() => {
      cancelHold.current = null;
      setHolding(false);
      onConfirm();
    }, HOLD_MS);
  }

  function release() {
    if (!cancelHold.current) return;
    cancelHold.current();
    cancelHold.current = null;
    setHolding(false);
    setTooShort(true);
  }

  return (
    <section className="admin-card u7-confirm" role="dialog" aria-labelledby="u7-confirm-title">
      <h3 className="admin-dialog-title" id="u7-confirm-title">
        {COPY.confirmTitle}
      </h3>
      <p className="u7-confirm-text" id="u7-confirm-text" data-testid="confirm-text">
        {counts === null
          ? COPY.confirmNoCounts
          : COPY.confirmCounts(counts.guests, counts.flowers, counts.photos)}
      </p>
      <HoldToConfirmButton
        label={COPY.hold}
        testId="hold-delete-all"
        disabled={busy}
        holding={holding}
        describedBy="u7-confirm-text"
        onPress={press}
        onRelease={release}
      />
      {tooShort && (
        <p className="admin-muted" role="status" data-testid="hold-longer">
          {COPY.holdLonger}
        </p>
      )}
      <button
        type="button"
        className="admin-button admin-button-quiet"
        data-testid="confirm-cancel"
        onClick={onCancel}
      >
        {COPY.cancel}
      </button>
    </section>
  );
}
