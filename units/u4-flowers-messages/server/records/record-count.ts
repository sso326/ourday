/**
 * C5 guest record-count column 꽃·메시지 (BR5.2). U3 calls it only inside a request
 * that passed C6 requireAdmin. Order 40 follows the C7 step order of the same records.
 */
import type { GuestRecordCountRegistration } from '@contracts/admin-console-slots';
import type { GardenRecordsReader } from '@contracts/garden-records-read';

export const RECORD_COUNT_ID = 'flowers-messages';

export function createRecordCount(reader: GardenRecordsReader): GuestRecordCountRegistration {
  return {
    id: RECORD_COUNT_ID,
    order: 40,
    label: '꽃·메시지',
    countByGuest: (guestIds) => reader.countRecordsByGuest(guestIds),
  };
}
