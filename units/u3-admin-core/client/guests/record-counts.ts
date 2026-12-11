/** "꽃 1 · 메시지 1 · 사진 2": registered count columns, "?" when unknown (BR5.4). */
import type { GuestRow, RecordCountColumn } from '../admin-api';
import { COPY } from '../copy';

export function formatCounts(guest: GuestRow, columns: readonly RecordCountColumn[]): string {
  return columns
    .map((column) => {
      const count = guest.counts[column.id];
      return `${column.label} ${typeof count === 'number' ? count : COPY.guests.unknownCount}`;
    })
    .join(' · ');
}
