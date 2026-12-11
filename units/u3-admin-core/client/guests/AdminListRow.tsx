/**
 * One guest line. The nickname is shown as text only (React escapes it; it is
 * never read as markup); long names and emoji are cut to one line by CSS.
 */
import type { GuestRow, RecordCountColumn } from '../admin-api';
import { COPY } from '../copy';
import { formatCounts } from './record-counts';

export interface AdminListRowProps {
  readonly guest: GuestRow;
  readonly columns: readonly RecordCountColumn[];
  onOpen(guest: GuestRow): void;
}

export function AdminListRow({ guest, columns, onOpen }: AdminListRowProps) {
  const counts = formatCounts(guest, columns);
  return (
    <li className="admin-list-row">
      <button
        type="button"
        className="admin-list-button"
        onClick={() => onOpen(guest)}
        aria-label={COPY.guests.open(guest.nickname)}
        data-testid={`guest-row-${guest.guestId}`}
      >
        <span className="admin-list-name" data-testid="guest-nickname">
          {guest.nickname}
        </span>
        {counts && (
          <span className="admin-list-counts admin-muted" data-testid="guest-counts">
            {counts}
          </span>
        )}
        <span className="admin-list-arrow" aria-hidden="true">
          ›
        </span>
      </button>
    </li>
  );
}
