/**
 * "숨겼어요 [되돌리기]" for 5 seconds after a hide (A2, BR4.3). It goes away by
 * itself; pressing 되돌리기 calls onUndo (show again) and the caller closes it.
 */
import { useEffect } from 'react';
import { COPY } from '../copy';

export const UNDO_TOAST_MS = 5_000;

export interface UndoToastProps {
  readonly onUndo: () => void;
  /** Called when the time is up. */
  readonly onTimeout: () => void;
  readonly durationMs?: number;
  /** True while the undo request is on its way. */
  readonly busy?: boolean;
}

export function UndoToast({ onUndo, onTimeout, durationMs = UNDO_TOAST_MS, busy }: UndoToastProps) {
  useEffect(() => {
    const timer = setTimeout(onTimeout, durationMs);
    return () => clearTimeout(timer);
  }, [onTimeout, durationMs]);

  return (
    <div className="admin-toast u4-admin-undo" role="status" data-testid="messages-undo-toast">
      <span>{COPY.admin.hiddenToast}</span>
      <button
        type="button"
        className="admin-link-button"
        onClick={onUndo}
        disabled={busy}
        data-testid="messages-undo-button"
      >
        {COPY.admin.undo}
      </button>
    </div>
  );
}
