/**
 * Bottom sheet frame for the C4 sheet slot (and U1's own customize sheet):
 * a modal dialog, Escape closes, focus stays inside, focus returns on close.
 */
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { COPY } from '../copy';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface SheetProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly testId?: string;
  /** Extra control in the header (e.g. "처음 모습으로"). */
  readonly headerAction?: ReactNode;
  readonly focusKey?: string;
}

export function Sheet({ title, onClose, children, testId = 'sheet', headerAction, focusKey }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = `${testId}-title`;

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => { if (opener?.isConnected) opener.focus(); };
  }, []);
  useEffect(() => {
    const first = focusable()[0];
    (first ?? panel.current)?.focus();
  }, [focusKey]);

  function focusable() {
    return [...(panel.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
      .filter(el => el.tabIndex >= 0 && !el.closest('[hidden], [inert]'));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab' || !panel.current) return;
    const items = focusable();
    if (items.length === 0) return;
    const first = items[0] as HTMLElement;
    const last = items[items.length - 1] as HTMLElement;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="od-sheet-backdrop" data-testid={`${testId}-backdrop`} onClick={onClose}>
      <div
        ref={panel}
        className="od-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-testid={testId}
        onKeyDown={onKeyDown}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="od-sheet-header">
          <h2 id={titleId} className="od-sheet-title">
            {title}
          </h2>
          {headerAction}
          <button
            type="button"
            className="od-sheet-close" aria-label={COPY.closeSheet}
            data-testid={`${testId}-close`}
            onClick={onClose}
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M5 5L15 15M15 5L5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
