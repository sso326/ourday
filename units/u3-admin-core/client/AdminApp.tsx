/**
 * /admin entry (BR5.2). Checks the session with "me" first, then draws the
 * console or the login screen. Whenever an admin API answers NOT_ADMIN or
 * SESSION_EXPIRED the console goes back to login; after signing in again the
 * tab that was open comes back.
 */
import { useCallback, useEffect, useState } from 'react';
import type { AdminSessionEndReason, AdminTabRegistration } from '@contracts/admin-console-slots';
import type { AdminConsoleApi, AdminIdentity } from './admin-api';
import { COPY } from './copy';
import { AdminLoginScreen } from './login/AdminLoginScreen';
import { AdminShell } from './shell/AdminShell';

export interface AdminAppProps {
  readonly api: AdminConsoleApi;
  /** Registered tabs in BR5.1 order (tab-registry). */
  readonly tabs: readonly AdminTabRegistration[];
}

type AppState =
  | { readonly kind: 'checking' }
  | { readonly kind: 'signedIn'; readonly admin: AdminIdentity }
  | { readonly kind: 'signedOut'; readonly reason: AdminSessionEndReason | null };

export function AdminApp({ api, tabs }: AdminAppProps) {
  const [state, setState] = useState<AppState>({ kind: 'checking' });
  const [activeTabId, setActiveTabId] = useState<string | null>(tabs[0]?.id ?? null);

  const sessionEnded = useCallback((reason: AdminSessionEndReason | null) => {
    setState({ kind: 'signedOut', reason: reason === 'SESSION_EXPIRED' ? reason : null });
  }, []);

  useEffect(() => {
    api.setSessionEndedHandler(sessionEnded);
    let live = true;
    void api.me().then((result) => {
      if (!live) return;
      if (result.ok) setState({ kind: 'signedIn', admin: result.value });
      else sessionEnded(result.error.code === 'SESSION_EXPIRED' ? 'SESSION_EXPIRED' : null);
    });
    return () => {
      live = false;
      api.setSessionEndedHandler(null);
    };
  }, [api, sessionEnded]);

  if (state.kind === 'checking') {
    return (
      <main className="admin-page" data-testid="admin-checking">
        <section className="admin-card" aria-busy="true">
          <p className="admin-muted">{COPY.loading}</p>
        </section>
      </main>
    );
  }
  if (state.kind === 'signedOut') {
    return (
      <AdminLoginScreen
        api={api}
        notice={state.reason}
        onSignedIn={(admin) => setState({ kind: 'signedIn', admin })}
      />
    );
  }
  return (
    <AdminShell
      api={api}
      admin={state.admin}
      tabs={tabs}
      activeTabId={activeTabId}
      onSelectTab={setActiveTabId}
      onSessionEnded={sessionEnded}
      onSignedOut={() => sessionEnded(null)}
    />
  );
}
