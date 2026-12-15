/**
 * C7 deletion step `photos.photos` (order 50, BR6.1, BR6.2).
 * - deleteOne runs in the guest's queue, after any upload of that guest in progress.
 *   For each of the guest's photos (any status) it deletes both files, then the
 *   record. If a file cannot be deleted it stops with STORAGE_UNAVAILABLE (retryable):
 *   what was deleted stays deleted, the failing photo's record stays so a rerun finds
 *   its files again. `removed` counts records. The guest's 1-minute upload times go.
 * - deleteAll deletes every file under photos/ (orphans included, BR2.6), then every
 *   record, then all upload times.
 * - With no store configured (U5 off) files cannot be deleted, so a guest with photo
 *   records gets STORAGE_UNAVAILABLE instead of a records-only deletion; a guest with
 *   none gets removed 0.
 */
import { err, guard, ok, type Result } from '@contracts/common';
import { DELETION_STEP_ORDER, type DeletionStep } from '@contracts/guest-deletion';
import type { UploadLimit } from '../../domain/upload-limit';
import { filesOfPhoto, PHOTO_PREFIX, type PhotoStorage } from '../storage/photo-storage';
import { guestKey, type KeyedQueue } from './keyed-queue';
import type { PhotoRepository } from './photo-repository';

export const DELETION_STEP_ID = 'photos.photos';

const unconfigured = <T>(): Result<T> =>
  err<T>('STORAGE_UNAVAILABLE', 'photo store not configured; files cannot be deleted', true);

export function createDeletionStep(deps: {
  /** null while U5 is off (no store configured). */
  readonly storage: PhotoStorage | null;
  readonly repo: PhotoRepository;
  readonly queue: KeyedQueue;
  readonly limit: UploadLimit;
}): DeletionStep {
  const { storage, repo, queue, limit } = deps;
  return {
    id: DELETION_STEP_ID,
    order: DELETION_STEP_ORDER[DELETION_STEP_ID],
    deleteOne: (guestId) =>
      guard('photos.deleteOne', () =>
        queue.run(guestKey(guestId), async () => {
          const ids = await repo.photoIdsOfGuest(guestId);
          if (!ids.ok) return ids;
          if (ids.value.length === 0) {
            limit.forget(guestId);
            return ok({ removed: 0 });
          }
          if (storage === null) return unconfigured();
          let removed = 0;
          for (const photoId of ids.value) {
            for (const key of filesOfPhoto(photoId)) {
              const gone = await storage.delete(key);
              if (!gone.ok) return gone;
            }
            const record = await repo.deleteOne(photoId);
            if (!record.ok) return record;
            removed += record.value.removed;
          }
          limit.forget(guestId);
          return ok({ removed });
        }),
      ),
    deleteAll: () =>
      guard('photos.deleteAll', async () => {
        if (storage === null) return unconfigured();
        const files = await storage.deletePrefix(PHOTO_PREFIX);
        if (!files.ok) return files;
        const records = await repo.deleteAll();
        if (!records.ok) return records;
        limit.clear();
        return ok({ removed: records.value.removed });
      }),
  };
}
