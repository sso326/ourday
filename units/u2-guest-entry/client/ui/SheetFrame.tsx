/**
 * Bottom sheet frame for U2's own sheets (wedding info before the garden, G3,
 * the first recovery code, G6 wedding info). Same look and behaviour as the
 * shell's sheet: a modal dialog, Escape closes, focus stays inside and goes back
 * to the opener on close. Kept in U2 so U2 never imports U1.
 */
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { COPY } from '../copy';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface SheetFrameProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly testId?: string;
}

export function SheetFrame({ title, onClose, children, testId = 'u2-sheet' }: SheetFrameProps) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = `${testId}-title`;

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const first = focusable()[0];
    (first ?? panel.current)?.focus();
    return () => { if (opener?.isConnected) opener.focus(); };
  }, []);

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
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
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
