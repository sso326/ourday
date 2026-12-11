/** A2 header: title, mode chip, guests present, display name, logout. */
import type { AdminIdentity } from '../admin-api';
import { COPY } from '../copy';
import type { SummaryState } from './AdminShell';

export interface AdminHeaderProps {
  readonly admin: AdminIdentity;
  readonly summary: SummaryState;
  readonly loggingOut: boolean;
  onLogout(): void;
}

export function AdminHeader({ admin, summary, loggingOut, onLogout }: AdminHeaderProps) {
  return (
    <header className="admin-header" data-testid="admin-header">
      <h1 className="admin-header-title">{COPY.appTitle}</h1>
      <div className="admin-header-status" aria-live="polite">
        {summary.kind === 'loading' && <span className="admin-muted">{COPY.loading}</span>}
        {summary.kind === 'failed' && (
          <span className="admin-chip admin-chip-warning" data-testid="summary-failed">
            {COPY.shell.summaryFailed}
          </span>
        )}
        {summary.kind === 'ready' && (
          <>
            <span
              className={`admin-chip admin-chip-${summary.summary.mode}`}
              data-testid="mode-chip"
              data-mode={summary.summary.mode}
            >
              {COPY.modes[summary.summary.mode]}
            </span>
            {summary.summary.guestsPresent !== null && (
              <span className="admin-muted" data-testid="guests-present">
                {COPY.shell.present(summary.summary.guestsPresent)}
              </span>
            )}
          </>
        )}
      </div>
      <div className="admin-header-user">
        <span className="admin-display-name" data-testid="display-name">
          {admin.displayName}
        </span>
        <button
          type="button"
          className="admin-button admin-button-quiet"
          onClick={onLogout}
          disabled={loggingOut}
          data-testid="logout-button"
        >
          {COPY.shell.logout}
        </button>
      </div>
    </header>
  );
}
