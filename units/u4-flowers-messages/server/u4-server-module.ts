/**
 * U4's one server piece (infrastructure-specification "서버 시작"). apps/web
 * composes it after U3 and hands it U1's C1 and C3 and U3's C2 and C6.
 *
 * At start it computes the 360 spots (fails when the map has fewer, BR1.1) and
 * reads every flower into memory (fails when the database cannot be read or a
 * stored spot is not on the map, BR1.5). Then it gives:
 * - recordsRead (C8) for U6 and U7,
 * - deletionStep (C7, records.flowers-messages, order 40) for U3's registry,
 * - recordCount (C5 column 꽃·메시지) for U3's guest list,
 * - registerRoutes: the guest API (/api/flowers) and the admin API (/admin/api/messages).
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
import { createOriginCheck } from './http/origin';
import { silentLogger, type ServerLogger } from './logger';
import { createDeletionStep } from './records/deletion-step';
import { createFlowerRepository } from './records/flower-repository';
import { createFlowerService } from './records/flower-service';
import { loadFlowerStore } from './records/flower-store';
import { createKeyedQueue } from './records/keyed-queue';
import { createModerationService } from './records/moderation-service';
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
}

export interface U4ServerModule {
  readonly recordsRead: GardenRecordsReader;
  readonly deletionStep: DeletionStep;
  readonly recordCount: GuestRecordCountRegistration;
  registerRoutes(app: FastifyInstance): Promise<void>;
  /** U4 holds no timers or connections; kept so apps/web closes every Unit the same way. */
  close(): void;
}

/** Throws when U4 cannot start; apps/web then does not start (infrastructure design). */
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
  const loaded = await loadFlowerStore({
    repo,
    spots: spots.value,
    guests: options.guests,
    logger,
  });
  if (!loaded.ok) throw new Error(`flowers: ${loaded.error.code} ${loaded.error.message}`);
  const store = loaded.value;

  const queue = createKeyedQueue();
  const flowers = createFlowerService({
    store,
    repo,
    gardenState: options.gardenState,
    channel: options.channel,
    queue,
    clock,
    logger,
    newId: randomUUID,
  });
  const moderation = createModerationService({
    store,
    repo,
    channel: options.channel,
    queue,
    clock,
    logger,
  });
  const recordsRead = createRecordsReader(store);
  const isAllowedOrigin = createOriginCheck(options.allowedOrigins);

  return {
    recordsRead,
    deletionStep: createDeletionStep({ store, repo, queue }),
    recordCount: createRecordCount(recordsRead),
    async registerRoutes(app) {
      await registerFlowerRoutes(app, {
        guests: options.guests,
        flowers,
        isAllowedOrigin,
        logger,
      });
      await registerMessageAdminRoutes(app, {
        adminAccess: options.adminAccess,
        moderation,
        isAllowedOrigin,
        logger,
      });
    },
    close: () => undefined,
  };
}
