/**
 * U4's one server piece (infrastructure-specification "서버 시작"). apps/web
 * composes it after U3 and hands it U1's C1 and C3 and U3's C2 and C6.
 *
 * At start it computes the 360 spots (fails when the map has fewer, BR1.1) and
 * reads every flower into memory (flower-start.ts). A stored spot that is not on
 * the map stops the start (BR1.5). A list that cannot be read in three tries does
 * not: U4 is put together "off" (BR1.6, W9) and the other Units start as usual.
 * Either way it gives:
 * - recordsRead (C8) for U6 and U7 (INTERNAL while off),
 * - deletionStep (C7, records.flowers-messages, order 40) for U3's registry
 *   (database only while off),
 * - recordCount (C5 column 꽃·메시지) for U3's guest list (INTERNAL while off),
 * - registerRoutes: the guest API (/api/flowers), the admin API (/admin/api/messages) and
 *   the venue screen's read-only flower list (/admin/api/flowers, U6 follow-up); while off
 *   they still check the guest or admin and the origin first, then answer
 *   FLOWERS_UNAVAILABLE (503).
 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { AdminAccessApi } from '@contracts/admin-access';
import type { GuestRecordCountRegistration } from '@contracts/admin-console-slots';
import type { GardenChannelApi } from '@contracts/garden-realtime';
import type { GardenRecordsReader } from '@contracts/garden-records-read';
import type { GardenStateReader } from '@contracts/garden-state';
import type { DeletionStep } from '@contracts/guest-deletion';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import { computeFlowerSpots } from '../domain/flower-spots';
import { systemClock, type Clock } from './clock';
import type { Database } from './db/queryable';
import { registerFlowerRoutes } from './http/flower-routes';
import { registerMessageAdminRoutes } from './http/message-admin-routes';
import { registerVenueFlowerRoutes } from './http/venue-flower-routes';
import { createOriginCheck } from './http/origin';
import { silentLogger, type ServerLogger } from './logger';
import { createDeletionStep } from './records/deletion-step';
import { createFlowerRepository } from './records/flower-repository';
import { createFlowerService, type FlowerService } from './records/flower-service';
import { startFlowerStore, type StartTimers } from './records/flower-start';
import type { FlowerStore } from './records/flower-store';
import {
  unavailableFlowerService,
  unavailableModerationService,
  unavailableRecordsReader,
} from './records/flowers-off';
import { createKeyedQueue } from './records/keyed-queue';
import { createModerationService, type ModerationService } from './records/moderation-service';
import { createRecordCount } from './records/record-count';
import { createRecordsReader } from './records/records-read';

export interface U4ServerModuleOptions {
  readonly db: Database;
  readonly guests: Pick<GuestIdentityApi, 'getGuestFromRequest' | 'getGuest'>;
  readonly gardenState: GardenStateReader;
  readonly channel: Pick<GardenChannelApi, 'publish'>;
  readonly adminAccess: AdminAccessApi;
  readonly allowedOrigins: readonly string[];
  readonly clock?: Clock;
  readonly logger?: ServerLogger;
  /** The waits and the per-read deadline of the start reads; tests pass instant ones. */
  readonly startTimers?: StartTimers;
}

export interface U4ServerModule {
  /** 'off' when the flower list could not be read at start (BR1.6); stays so until restart. */
  readonly flowers: 'on' | 'off';
  readonly recordsRead: GardenRecordsReader;
  readonly deletionStep: DeletionStep;
  readonly recordCount: GuestRecordCountRegistration;
  registerRoutes(app: FastifyInstance): Promise<void>;
  /** U4 holds no timers or connections; kept so apps/web closes every Unit the same way. */
  close(): void;
}

interface Services {
  readonly flowers: FlowerService;
  readonly moderation: ModerationService;
  readonly recordsRead: GardenRecordsReader;
}

/** Throws when U4 cannot start (BR1.1, BR1.5); apps/web then does not start. */
export async function createU4ServerModule(
  options: U4ServerModuleOptions,
): Promise<U4ServerModule> {
  if (options.allowedOrigins.length === 0)
    throw new Error('at least one allowed origin is required');
  const clock = options.clock ?? systemClock;
  const logger = options.logger ?? silentLogger;

  const spots = computeFlowerSpots();
  if (!spots.ok) throw new Error(`flower spots: ${spots.error.message}`);
  const repo = createFlowerRepository({ db: options.db, logger });
  const started = await startFlowerStore({
    repo,
    spots: spots.value,
    guests: options.guests,
    logger,
    ...(options.startTimers ? { timers: options.startTimers } : {}),
  });
  if (!started.ok) throw new Error(`flowers: ${started.error.code} ${started.error.message}`);
  const store: FlowerStore | null = started.value.kind === 'on' ? started.value.store : null;

  const queue = createKeyedQueue();
  const services: Services =
    store === null
      ? {
          flowers: unavailableFlowerService,
          moderation: unavailableModerationService,
          recordsRead: unavailableRecordsReader,
        }
      : {
          flowers: createFlowerService({
            store,
            repo,
            gardenState: options.gardenState,
            channel: options.channel,
            queue,
            clock,
            logger,
            newId: randomUUID,
          }),
          moderation: createModerationService({
            store,
            repo,
            channel: options.channel,
            queue,
            clock,
            logger,
          }),
          recordsRead: createRecordsReader(store),
        };
  const isAllowedOrigin = createOriginCheck(options.allowedOrigins);

  return {
    flowers: store === null ? 'off' : 'on',
    recordsRead: services.recordsRead,
    deletionStep: createDeletionStep({ store, repo, queue }),
    recordCount: createRecordCount(services.recordsRead),
    async registerRoutes(app) {
      await registerFlowerRoutes(app, {
        guests: options.guests,
        flowers: services.flowers,
        isAllowedOrigin,
        logger,
      });
      await registerMessageAdminRoutes(app, {
        adminAccess: options.adminAccess,
        moderation: services.moderation,
        isAllowedOrigin,
        logger,
      });
      await registerVenueFlowerRoutes(app, {
        adminAccess: options.adminAccess,
        flowers: services.flowers,
        logger,
      });
    },
    close: () => undefined,
  };
}
