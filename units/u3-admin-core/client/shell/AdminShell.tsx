/**
 * A2 frame: header, tab navigation, and the selected tab piece (C5). A tab
 * piece is drawn only inside this frame and gets the admin API client and the
 * "session ended" callback; it never calls another piece.
 */
import { useEffect, useState } from 'react';
import type { AdminSessionEndReason, AdminTabRegistration } from '@contracts/admin-console-slots';
import type { AdminConsoleApi, AdminIdentity, AdminSummary } from '../admin-api';
import { AdminHeader } from './AdminHeader';
import { AdminTabNav } from './AdminTabNav';

export interface AdminShellProps {
  readonly api: AdminConsoleApi;
  readonly admin: AdminIdentity;
  readonly tabs: readonly AdminTabRegistration[];
  readonly activeTabId: string | null;
  onSelectTab(id: string): void;
  onSessionEnded(reason: AdminSessionEndReason): void;
  onSignedOut(): void;
}

export type SummaryState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly summary: AdminSummary }
  | { readonly kind: 'failed' };

export function AdminShell(props: AdminShellProps) {
  const { api, tabs } = props;
  const active = tabs.find((t) => t.id === props.activeTabId) ?? tabs[0] ?? null;
  const [summary, setSummary] = useState<SummaryState>({ kind: 'loading' });
  const [loggingOut, setLoggingOut] = useState(false);

  // The summary is read when the shell opens and whenever the tab changes.
  useEffect(() => {
    let live = true;
    void api.summary().then((result) => {
      if (live)
        setSummary(result.ok ? { kind: 'ready', summary: result.value } : { kind: 'failed' });
    });
    return () => {
      live = false;
    };
  }, [api, active?.id]);

  async function logout() {
    setLoggingOut(true);
    await api.logout();
    props.onSignedOut();
  }

  const Piece = active?.component;
  return (
    <div className="admin-shell" data-testid="admin-shell">
      <AdminHeader
        admin={props.admin}
        summary={summary}
        loggingOut={loggingOut}
        onLogout={() => void logout()}
      />
      <div className="admin-body">
        <AdminTabNav tabs={tabs} activeId={active?.id ?? null} onSelect={props.onSelectTab} />
        <main className="admin-content" data-testid="admin-content">
          {Piece && <Piece api={api} onSessionEnded={props.onSessionEnded} />}
        </main>
      </div>
    </div>
  );
}
