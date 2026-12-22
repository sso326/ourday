/**
 * U7's server piece (Memory Garden retention and delete-all). apps/web puts it together after
 * U6 with:
 * - C1 listGuests (U1) and C9 countPhotosByGuest (U5, or a reader answering 0 when U5 is left
 *   out) and C8 countFlowers (U4) for the confirm counts,
 * - C2 reader (U3) for the retention date and the farewell values,
 * - C6 (U3) for every admin route,
 * - C7 runGuestDeletion and the status read (U3),
 * - the catalog entries approved for memory (for the farewell picture).
 *
 * At start it reads the retention window (one read, three retries; the server starts anyway,
 * project.md Mandated). U7 keeps no data of its own and adds no table: the running flag is
 * memory only, the run is C7's deletion record (infrastructure design).
 */
import type { FastifyInstance } from 'fastify';
import type { AdminAccessApi } from '@contracts/admin-access';
import type { GardenRecordsReader } from '@contracts/garden-records-read';
import type { GardenStateReader } from '@contracts/garden-state';
import type { GuestDeletionStatusReader, RunGuestDeletion } from '@contracts/guest-deletion';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import type { PhotosReader } from '@contracts/photos-read';
import { MEMORY_ART } from '../client/memory-art-slots';
import type { MemoryArtSlots } from '../domain/memory-view';
import { systemClock, type Clock } from './clock';
import { createDeleteAllJob, type DeleteAllJob } from './delete-all-job';
import { createOriginCheck } from './http/origin';
import { registerRetentionAdminRoutes } from './http/retention-admin-routes';
import { registerRetentionGuard } from './http/retention-guard';
import { silentLogger, type ServerLogger } from './logger';
import { memoryAssetUrl, type MemoryAsset } from './memory-assets';
import { loadRetentionWindow, type RetentionWindowSource } from './retention-window-loader';

export interface U7ServerModuleOptions {
  readonly guests: Pick<GuestIdentityApi, 'listGuests'>;
  readonly gardenState: GardenStateReader;
  readonly adminAccess: AdminAccessApi;
  readonly runGuestDeletion: RunGuestDeletion;
  readonly deletionStatus: GuestDeletionStatusReader;
  readonly records: Pick<GardenRecordsReader, 'countFlowers'>;
  readonly photos: Pick<PhotosReader, 'countPhotosByGuest'>;
  readonly allowedOrigins: readonly string[];
  /** Catalog entries approved with usage memory (memoryAssetsOf). */
  readonly memoryAssets: readonly MemoryAsset[];
  /** The picture table; tests may pass another. Default MEMORY_ART. */
  readonly art?: MemoryArtSlots;
  readonly clock?: Clock;
  readonly logger?: ServerLogger;
  /** The wait between window reads at start (tests record it instead of sleeping). */
  readonly wait?: (ms: number) => Promise<void>;
}

export interface U7ServerModule {
  readonly window: RetentionWindowSource;
  readonly deleteAll: DeleteAllJob;
  /** Adds the retention guard; call before any other Unit's routes. */
  registerGuard(app: FastifyInstance): Promise<void>;
  registerRoutes(app: FastifyInstance): Promise<void>;
  close(): void;
}

export async function createU7ServerModule(
  options: U7ServerModuleOptions,
): Promise<U7ServerModule> {
  const clock = options.clock ?? systemClock;
  const logger = options.logger ?? silentLogger;
  const art = options.art ?? MEMORY_ART;
  const window = await loadRetentionWindow({
    gardenState: options.gardenState,
    clock,
    logger,
    ...(options.wait === undefined ? {} : { wait: options.wait }),
  });
  const deleteAll = createDeleteAllJob({
    runGuestDeletion: options.runGuestDeletion,
    deletionStatus: options.deletionStatus,
    logger,
  });
  const farewellPictureUrl =
    art.farewell === null
      ? null
      : memoryAssetUrl(options.memoryAssets, art.farewell.asset, art.farewell.file);

  return {
    window,
    deleteAll,
    async registerGuard(app) {
      registerRetentionGuard(app, { windowSource: window, farewellPictureUrl, clock, logger });
    },
    async registerRoutes(app) {
      await registerRetentionAdminRoutes(app, {
        adminAccess: options.adminAccess,
        guests: options.guests,
        records: options.records,
        photos: options.photos,
        deletionStatus: options.deletionStatus,
        windowSource: window,
        job: deleteAll,
        isAllowedOrigin: createOriginCheck(options.allowedOrigins),
        clock,
        logger,
      });
    },
    close() {
      // No timers of its own. A run still working finishes in U3's runner; the record shows
      // it as stopped after a restart and a new start resumes it (BR4.7).
    },
  };
}
