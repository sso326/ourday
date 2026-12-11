/**
 * A5 guest records (U3 tab, id `guests`). Reads the guest list with the
 * registered count columns (BR5.3, BR5.4), filters by name, opens one guest's
 * card to delete their records, and shows the deletion history.
 */
import { useCallback, useEffect, useState } from 'react';
import type { AdminTabProps, AdminTabRegistration } from '@contracts/admin-console-slots';
import { nicknameMatches } from '../../domain/admin-tabs';
import { adminRequests, type GuestList, type GuestRow } from '../admin-api';
import { COPY } from '../copy';
import { AdminListRow } from './AdminListRow';
import { DeletionHistory } from './DeletionHistory';
import { GuestRecordCard } from './GuestRecordCard';
import { GuestSearchField } from './GuestSearchField';

type ListState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'error' }
  | { readonly kind: 'ready'; readonly list: GuestList };

/**
 * A NOT_ADMIN / SESSION_EXPIRED answer reaches the shell through the API client
 * (C5 AdminApiClient), which shows the login screen with the right notice; this
 * tab only closes what it had open.
 */
export function GuestRecordsTab({ api }: AdminTabProps) {
  const [state, setState] = useState<ListState>({ kind: 'loading' });
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<GuestRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [historyKey, setHistoryKey] = useState(0);

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    const result = await adminRequests.listGuests(api);
    setState(result.ok ? { kind: 'ready', list: result.value } : { kind: 'error' });
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  function afterDelete(
    outcome: 'deleted' | 'notFound' | 'sessionEnded',
    stepsSkipped: readonly string[],
  ) {
    setSelected(null);
    if (outcome === 'sessionEnded') return;
    if (outcome === 'notFound') setToast(COPY.guests.alreadyDeleted);
    // BR4.2: never a plain "지웠어요" when some kinds of records were not deleted.
    else if (stepsSkipped.length > 0) setToast(COPY.guests.deletedWithSkips(stepsSkipped));
    else setToast(COPY.guests.deleted);
    setHistoryKey((k) => k + 1);
    void load();
  }

  const reload = (
    <button
      type="button"
      className="admin-link-button"
      onClick={() => void load()}
      data-testid="guests-reload"
    >
      {COPY.guests.reload}
    </button>
  );

  let body;
  if (state.kind === 'loading') {
    body = (
      <p className="admin-muted" data-testid="guests-loading">
        {COPY.loading}
      </p>
    );
  } else if (state.kind === 'error') {
    body = (
      <p className="admin-form-error" role="alert" data-testid="guests-error">
        {COPY.guests.error} {reload}
      </p>
    );
  } else if (state.list.guests.length === 0) {
    body = (
      <p className="admin-muted" data-testid="guests-empty">
        {COPY.guests.empty}
      </p>
    );
  } else {
    const { list } = state;
    const shown = list.guests.filter((g) => nicknameMatches(g.nickname, query));
    body = (
      <>
        {list.partial && (
          <p className="admin-warning" role="status" data-testid="guests-partial">
            {COPY.guests.partial} {reload}
          </p>
        )}
        <GuestSearchField value={query} onChange={setQuery} />
        {shown.length === 0 ? (
          <p className="admin-muted" data-testid="guests-no-match">
            {COPY.guests.noMatch(query.trim())}
          </p>
        ) : (
          <ul className="admin-list" data-testid="guest-list">
            {shown.map((guest) => (
              <AdminListRow
                key={guest.guestId}
                guest={guest}
                columns={list.columns}
                onOpen={setSelected}
              />
            ))}
          </ul>
        )}
      </>
    );
  }

  return (
    <div className="admin-tab-panel" data-testid="guests-tab">
      {toast && (
        <p className="admin-toast" role="status" data-testid="guests-toast">
          {toast}
        </p>
      )}
      {selected && state.kind === 'ready' ? (
        <GuestRecordCard
          api={api}
          guest={selected}
          columns={state.list.columns}
          onClose={() => setSelected(null)}
          onOutcome={afterDelete}
        />
      ) : (
        body
      )}
      <DeletionHistory api={api} reloadKey={historyKey} onChanged={() => void load()} />
    </div>
  );
}

/** U3's own tab (BR5.1: id guests, order 30). */
export const GUESTS_TAB: AdminTabRegistration = {
  id: 'guests',
  order: 30,
  label: COPY.guests.tabLabel,
  component: GuestRecordsTab,
};
