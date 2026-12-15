/**
 * C9 PhotosReader (owner U5, BR8.1, BR8.2), read by U6 and U7 through apps/web.
 * Never throws: an unexpected failure is INTERNAL (retryable).
 * With no photo store configured (U5 off), listing answers STORAGE_UNAVAILABLE and
 * counting still works from the records.
 */
import { err, guard } from '@contracts/common';
import { PHOTOS_READ_ERRORS, type PhotosReader } from '@contracts/photos-read';
import type { PhotoReads } from './photo-reads';
import type { PhotoRepository } from './photo-repository';

export function createPhotosRead(deps: {
  /** null while U5 is off (no store configured). */
  readonly reads: PhotoReads | null;
  readonly repo: PhotoRepository;
}): PhotosReader {
  const { reads, repo } = deps;
  return {
    listApprovedPhotos: () =>
      guard('photos.listApprovedPhotos', async () =>
        reads === null
          ? err(PHOTOS_READ_ERRORS.STORAGE_UNAVAILABLE, 'photo store not configured', true)
          : reads.approvedPhotos(),
      ),
    countPhotosByGuest: (guestIds) =>
      guard('photos.countPhotosByGuest', () => repo.countByGuest(guestIds)),
  };
}
