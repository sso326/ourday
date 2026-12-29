/**
 * U5's one server piece (infrastructure-specification "서버 시작"). apps/web composes it
 * after U4 and hands it U1's C1, U3's C2 (reader and the photo-upload switch) and C6,
 * and the photo store.
 *
 * It reads no data at start (W7), so it cannot fail there. With no photo store
 * configured U5 is put together "off": `photos.storage_unconfigured` is logged (error,
 * with the reason apps/web gives, such as the memory store refused when deployed),
 * the garden starts as usual, and every photo request still checks the guest or the
 * admin and the origin first, then answers STORAGE_UNAVAILABLE (503) (project.md
 * Mandated: one Unit that cannot use its data turns off alone). Either way it gives:
 * - photosRead (C9) for U6 and U7 (listing is STORAGE_UNAVAILABLE while off),
 * - deletionStep (C7, photos.photos, order 50) for U3's registry,
 * - recordCount (C5 column 사진) for U3's guest list,
 * - registerRoutes: the guest API (/api/photos) and the admin API (/admin/api/photos).
 */
import { approvedPhotoZip } from './records/approved-photo-zip';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { AdminAccessApi } from '@contracts/admin-access';
import type { GuestRecordCountRegistration } from '@contracts/admin-console-slots';
import type { GardenStateReader, GardenStateWriter } from '@contracts/garden-state';
import type { DeletionStep } from '@contracts/guest-deletion';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import type { PhotosReader } from '@contracts/photos-read';
import { createUploadLimit } from '../domain/upload-limit';
import { systemClock, type Clock } from './clock';
import type { Database } from './db/queryable';
import { createPhotoProcessor } from './image/photo-processor';
import { registerPhotoAdminRoutes } from './http/photo-admin-routes';
import { createOriginCheck } from './http/origin';
import { registerPhotoRoutes } from './http/photo-routes';
import { silentLogger, type ServerLogger } from './logger';
import { createDeletionStep } from './records/deletion-step';
import { createKeyedQueue } from './records/keyed-queue';
import { createPhotoReads } from './records/photo-reads';
import { createPhotoRepository } from './records/photo-repository';
import { createPhotosRead } from './records/photos-read';
import { createProcessingSlots, type Schedule } from './records/processing-slots';
import { createRecordCount } from './records/record-count';
import { createReviewService } from './records/review-service';
import { createUploadService } from './records/upload-service';
import { withStoreLogging, type PhotoStorage } from './storage/photo-storage';

export interface U5ServerModuleOptions {
  readonly db: Database;
  readonly guests: Pick<GuestIdentityApi, 'getGuestFromRequest' | 'getGuest'>;
  readonly gardenState: GardenStateReader & Pick<GardenStateWriter, 'setPhotoUploadsOpen'>;
  readonly adminAccess: AdminAccessApi;
  /** null when no photo store is configured: U5 is off. */
  readonly storage: PhotoStorage | null;
  /**
   * Why U5 is off, when `storage` is null (for example the memory store refused in a
   * deployed environment). Logged with `photos.storage_unconfigured`; a fixed reason
   * word, never a setting's value.
   */
  readonly storageOffReason?: string;
  readonly allowedOrigins: readonly string[];
  readonly clock?: Clock;
  readonly logger?: ServerLogger;
  /** The 10-second slot wait and 60-second read deadline timer; tests pass a hand-driven one. */
  readonly schedule?: Schedule;
}

export interface U5ServerModule {
  /** 'off' when no photo store is configured; stays so until restart. */
  readonly photos: 'on' | 'off';
  readonly photosRead: PhotosReader;
  readonly deletionStep: DeletionStep;
  readonly recordCount: GuestRecordCountRegistration;
  registerRoutes(app: FastifyInstance): Promise<void>;
  /** U5 holds no connections; kept so apps/web closes every Unit the same way. */
  close(): void;
}

export function createU5ServerModule(options: U5ServerModuleOptions): U5ServerModule {
  if (options.allowedOrigins.length === 0)
    throw new Error('at least one allowed origin is required');
  const clock = options.clock ?? systemClock;
  const logger = options.logger ?? silentLogger;
  const repo = createPhotoRepository({ db: options.db, logger });
  const queue = createKeyedQueue();
  const limit = createUploadLimit();
  const storage = options.storage === null ? null : withStoreLogging(options.storage, logger);
  if (storage === null)
    logger.error({
      event: 'photos.storage_unconfigured',
      ...(options.storageOffReason ? { reason: options.storageOffReason } : {}),
    });

  const services =
    storage === null
      ? null
      : (() => {
          const reads = createPhotoReads({ repo, storage, guests: options.guests, clock });
          const slots = createProcessingSlots({
            monotonicMs: () => clock.monotonicMs(),
            ...(options.schedule ? { schedule: options.schedule } : {}),
          });
          return {
            reads,
            listExportPhotos: () => repo.listApproved(),
            exportZip: (ids: readonly string[]) => approvedPhotoZip(ids, repo, storage),
            upload: createUploadService({
              repo,
              storage,
              processor: createPhotoProcessor(),
              guests: options.guests,
              gardenState: options.gardenState,
              limit,
              slots,
              queue,
              clock,
              logger,
              newId: randomUUID,
              ...(options.schedule ? { schedule: options.schedule } : {}),
            }),
            review: createReviewService({ repo, gardenWriter: options.gardenState, clock, logger }),
          };
        })();
  const photosRead = createPhotosRead({ reads: services?.reads ?? null, repo });
  const isAllowedOrigin = createOriginCheck(options.allowedOrigins);

  return {
    photos: services === null ? 'off' : 'on',
    photosRead,
    deletionStep: createDeletionStep({ storage, repo, queue, limit }),
    recordCount: createRecordCount(photosRead),
    async registerRoutes(app) {
      await registerPhotoRoutes(app, {
        guests: options.guests,
        service: services,
        isAllowedOrigin,
        logger,
      });
      await registerPhotoAdminRoutes(app, {
        adminAccess: options.adminAccess,
        gardenState: options.gardenState,
        service: services,
        isAllowedOrigin,
        logger,
      });
    },
    close: () => undefined,
  };
}
