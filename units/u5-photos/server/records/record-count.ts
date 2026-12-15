/**
 * C5 guest record-count column 사진 (BR8.2). U3 calls it only inside a request that
 * passed C6 requireAdmin. Order 50 follows the C7 step order of the same records.
 */
import type { GuestRecordCountRegistration } from '@contracts/admin-console-slots';
import type { PhotosReader } from '@contracts/photos-read';

export const RECORD_COUNT_ID = 'photos';

export function createRecordCount(reader: PhotosReader): GuestRecordCountRegistration {
  return {
    id: RECORD_COUNT_ID,
    order: 50,
    label: '사진',
    countByGuest: (guestIds) => reader.countPhotosByGuest(guestIds),
  };
}
