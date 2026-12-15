/**
 * Photo review and the photo-upload switch (BR4.1, BR4.2, BR4.5). The admin routes call
 * these only after C6 requireAdmin passed, with that admin's id.
 * - review: approve, reject, take down, approve again. The same action on a photo
 *   already in that state succeeds without a change; other moves are INVALID_INPUT.
 *   The change is conditional on the status read, so two admins pressing different
 *   buttons at once leave one result, not a mix.
 * - setUploadsOpen: U3 owns the value (C2 setPhotoUploadsOpen) and tells the guests.
 */
import { err, ok, type Result } from '@contracts/common';
import type { GardenState, GardenStateWriter } from '@contracts/garden-state';
import { decideReview, reviewFields, type PhotoStatus } from '../../domain/photo-review';
import type { Clock } from '../clock';
import type { ServerLogger } from '../logger';
import type { PhotoRepository } from './photo-repository';

export interface ReviewAnswer {
  readonly photoId: string;
  readonly status: PhotoStatus;
  readonly changed: boolean;
}

export interface ReviewService {
  /** Errors: NOT_FOUND, INVALID_INPUT, INTERNAL. */
  review(adminId: string, photoId: string, to: string): Promise<Result<ReviewAnswer>>;
  setUploadsOpen(adminId: string, open: boolean): Promise<Result<GardenState>>;
}

export function createReviewService(deps: {
  readonly repo: PhotoRepository;
  readonly gardenWriter: Pick<GardenStateWriter, 'setPhotoUploadsOpen'>;
  readonly clock: Clock;
  readonly logger: ServerLogger;
}): ReviewService {
  const { repo, gardenWriter, clock, logger } = deps;
  return {
    async review(adminId, photoId, to) {
      const found = await repo.get(photoId);
      if (!found.ok) return found;
      if (found.value === null) return err('NOT_FOUND', 'no such photo');
      const from = found.value.status;
      const decision = decideReview(from, to);
      if (decision.kind === 'refused') return err('INVALID_INPUT', `cannot move ${from} to ${to}`);
      if (decision.kind === 'same') return ok({ photoId, status: from, changed: false });
      const target = to as 'approved' | 'rejected';
      const changed = await repo.setStatus(
        photoId,
        from,
        reviewFields(target, adminId, clock.now()),
      );
      if (!changed.ok) return changed;
      if (changed.value.changed === 0) {
        // Someone else changed or deleted it in between: answer what it is now.
        const now = await repo.get(photoId);
        if (!now.ok) return now;
        if (now.value === null) return err('NOT_FOUND', 'no such photo');
        if (now.value.status === target) return ok({ photoId, status: target, changed: false });
        return err('INVALID_INPUT', 'the photo changed meanwhile; read again');
      }
      logger.info({ event: 'photos.reviewed', photoId, adminId, from, to: target });
      return ok({ photoId, status: target, changed: true });
    },
    async setUploadsOpen(adminId, open) {
      const result = await gardenWriter.setPhotoUploadsOpen(adminId, open);
      if (result.ok) logger.info({ event: 'photos.uploads_toggled', adminId, open });
      return result;
    },
  };
}
