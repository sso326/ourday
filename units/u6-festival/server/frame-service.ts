/**
 * The celebration frame's list (functional-spec W3; rules.md BR1.1, BR1.2, BR1.7, BR7.3):
 *
 * - C2 first: outside the Festival the answer is the mode with empty lists, and C8 and C9
 *   are not read (BR1.2).
 * - C8 gives the flowers; only those with a message (C8 already answers `message: null`
 *   for hidden ones) go in, as { messageId, nickname, text } (BR1.1, BR7.3).
 * - C9 gives the approved photos as { photoId, nickname, url, urlExpiresAt }. When C9 fails
 *   (STORAGE_UNAVAILABLE or anything else) the answer has messages only and
 *   `photosUnavailable: true`, logged as `festival.photos_unavailable` (BR1.7).
 * - When C2 or C8 fails the whole answer fails (INTERNAL, retryable), logged as
 *   `festival.frame_failed` with who and the code (BR1.7).
 * - The venue answer adds festivalEndedAt (BR3.4, BR7.3); the guest answer never has it.
 */
import { internalError, ok, type Result } from '@contracts/common';
import type { GardenRecordsReader } from '@contracts/garden-records-read';
import type { GardenStateReader } from '@contracts/garden-state';
import type { PhotosReader } from '@contracts/photos-read';
import type { FrameMessage, FramePhoto, FramePool } from '../domain/frame-round';
import type { Clock } from './clock';
import type { ServerLogger } from './logger';

export type FrameReader = 'guest' | 'venue';

export interface FrameServiceDeps {
  readonly gardenState: GardenStateReader;
  readonly records: Pick<GardenRecordsReader, 'listVisibleFlowers'>;
  readonly photos: Pick<PhotosReader, 'listApprovedPhotos'>;
  readonly clock: Clock;
  readonly logger: ServerLogger;
}

export interface FrameService {
  guestPool(): Promise<Result<FramePool>>;
  venuePool(): Promise<Result<FramePool>>;
}

export function createFrameService(deps: FrameServiceDeps): FrameService {
  const failed = <T>(who: FrameReader, code: string): Result<T> => {
    deps.logger.warn({ event: 'festival.frame_failed', who, code }, 'frame read failed');
    // Whatever C2 or C8 answered, the screen only needs "try again later".
    return internalError(`${who} frame`);
  };

  async function read(who: FrameReader): Promise<Result<FramePool>> {
    try {
      const state = await deps.gardenState.getGardenState();
      if (!state.ok) return failed(who, state.error.code);
      const readAt = deps.clock.now().toISOString();
      const venueExtra = who === 'venue' ? { festivalEndedAt: state.value.festivalEndedAt } : {};
      if (state.value.mode !== 'festival') {
        return ok({
          mode: state.value.mode,
          ...venueExtra,
          messages: [],
          photos: [],
          photosUnavailable: false,
          readAt,
        });
      }
      const [flowers, photos] = await Promise.all([
        deps.records.listVisibleFlowers(),
        deps.photos.listApprovedPhotos(),
      ]);
      if (!flowers.ok) return failed(who, flowers.error.code);
      const messages: FrameMessage[] = [];
      for (const flower of flowers.value) {
        if (flower.message === null) continue;
        messages.push({
          messageId: flower.message.messageId,
          nickname: flower.nickname,
          text: flower.message.text,
        });
      }
      let framePhotos: FramePhoto[] = [];
      let photosUnavailable = false;
      if (photos.ok) {
        framePhotos = photos.value.map((p) => ({
          photoId: p.photoId,
          nickname: p.nickname,
          url: p.url,
          urlExpiresAt: p.urlExpiresAt,
        }));
      } else {
        photosUnavailable = true;
        deps.logger.warn(
          { event: 'festival.photos_unavailable', who, code: photos.error.code },
          'frame without photos',
        );
      }
      return ok({
        mode: state.value.mode,
        ...venueExtra,
        messages,
        photos: framePhotos,
        photosUnavailable,
        readAt,
      });
    } catch {
      return failed(who, 'INTERNAL');
    }
  }

  return {
    guestPool: () => read('guest'),
    venuePool: () => read('venue'),
  };
}
