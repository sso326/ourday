/**
 * U3's server slice in one object: admin access (C6), garden state (C2 reader
 * and writer), deletion registry, run and status read (C7), record-count columns (C5), the
 * admin routes, and the daily clean-up. apps/web composes it with U1.
 *
 * Start-up fails (throws) when the wedding info variables are invalid (BR3.3)
 * or the garden settings cannot be read or made (BR2.7).
 */
import type { FastifyInstance } from 'fastify';
import type { GuestRecordCountRegistry } from '@contracts/admin-console-slots';
import type { GardenChannelApi } from '@contracts/garden-realtime';
import type { GuestDeletionStatusReader, RunGuestDeletion } from '@contracts/guest-deletion';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import type { PresenceReader } from '@contracts/presence-read';
import { readWeddingInfo, type WeddingInfoEnv } from '../domain/wedding-info';
import { createAdminAccess, type AdminAccess } from './access/admin-access';
import type { ScryptParams } from './access/password';
import { systemClock, type Clock } from './clock';
import { createGuestRecordCountRegistry } from './console/guest-record-counts';
import type { Database } from './db/queryable';
import { createGardenOperations, type GardenOperations } from './garden/garden-operations';
import { registerAdminRoutes } from './http/admin-routes';
import { createOriginCheck } from './http/origin';
import { errorFields, silentLogger, type ServerLogger } from './logger';
import { createDeletionRecordRepository } from './retention/deletion-record-repository';
import { createDeletionRegistry, type DeletionRegistry } from './retention/deletion-registry';
import { createDeletionStatusReader } from './retention/deletion-status';
import { createGuestDeletionRunner, toRunGuestDeletion } from './retention/guest-deletion';

/** Finished sessions and stale lock records are removed once a day (BR1.6). */
export const DEFAULT_MAINTENANCE_INTERVAL_MS = 24 * 60 * 60 * 1000;

export interface U3ServerModuleOptions {
  readonly db: Database;
  /** WEDDING_VENUE_NAME, INVITATION_URL, DELETION_CONTACT (BR3.3). */
  readonly env: WeddingInfoEnv;
  /** C1 (owner U1). */
  readonly guests: Pick<GuestIdentityApi, 'getGuest' | 'listGuests'>;
  /** C3 publish (owner U1). */
  readonly channel: Pick<GardenChannelApi, 'publish'>;
  /** C10 (owner U1). */
  readonly presence: PresenceReader;
  readonly allowedOrigins: readonly string[];
  /** Built admin.html. */
  readonly adminPageTemplate: string;
  readonly clock?: Clock;
  readonly logger?: ServerLogger;
  readonly passwordHashParams?: ScryptParams;
  /** null turns the daily clean-up timer off (tests call runMaintenance). */
  readonly maintenanceIntervalMs?: number | null;
  readonly recordCountTimeoutMs?: number;
}

export interface U3ServerModule {
  readonly adminAccess: AdminAccess;
  readonly gardenState: GardenOperations;
  readonly deletionRegistry: DeletionRegistry;
  readonly runGuestDeletion: RunGuestDeletion;
  /** C7 status read of the latest "delete everything" run, for U7's admin API. */
  readonly deletionStatus: GuestDeletionStatusReader;
  readonly recordCounts: GuestRecordCountRegistry;
  registeredDeletionStepIds(): string[];
  registerRoutes(app: FastifyInstance): Promise<void>;
  runMaintenance(): Promise<void>;
  /** Stops the timer. Does not close the database. */
  close(): void;
}

export async function createU3ServerModule(
  options: U3ServerModuleOptions,
): Promise<U3ServerModule> {
  if (options.allowedOrigins.length === 0)
    throw new Error('at least one allowed origin is required');
  const weddingInfo = readWeddingInfo(options.env);
  if (!weddingInfo.ok) throw new Error(weddingInfo.error.message);

  const { db } = options;
  const clock = options.clock ?? systemClock;
  const logger = options.logger ?? silentLogger;

  const adminAccess = createAdminAccess({
    db,
    clock,
    logger,
    ...(options.passwordHashParams === undefined ? {} : { hashParams: options.passwordHashParams }),
  });
  const gardenState = await createGardenOperations({
    db,
    clock,
    logger,
    weddingInfo: weddingInfo.value,
    channel: options.channel,
  });
  const deletionRegistry = createDeletionRegistry();
  // One runner, so the admin API and the C7 view share one per-subject queue (BR4.7).
  const deletionRunner = createGuestDeletionRunner({
    db,
    clock,
    logger,
    registry: deletionRegistry,
    guests: options.guests,
  });
  const runGuestDeletion = toRunGuestDeletion(deletionRunner);
  const recordCounts = createGuestRecordCountRegistry({
    logger,
    ...(options.recordCountTimeoutMs === undefined
      ? {}
      : { timeoutMs: options.recordCountTimeoutMs }),
  });

  async function runMaintenance(): Promise<void> {
    const result = await adminAccess.cleanUp();
    if (result.ok) {
      logger.info({ event: 'admin.maintenance_done', ...result.value }, 'admin clean-up done');
    } else {
      logger.warn(
        { event: 'admin.maintenance_failed', code: result.error.code },
        'admin clean-up failed',
      );
    }
  }

  let timer: NodeJS.Timeout | null = null;
  const interval =
    options.maintenanceIntervalMs === undefined
      ? DEFAULT_MAINTENANCE_INTERVAL_MS
      : options.maintenanceIntervalMs;
  if (interval !== null) {
    timer = setInterval(() => {
      runMaintenance().catch((error: unknown) => {
        logger.warn(
          { event: 'admin.maintenance_failed', ...errorFields(error) },
          'admin clean-up failed',
        );
      });
    }, interval);
    timer.unref();
  }

  return {
    adminAccess,
    gardenState,
    deletionRegistry,
    runGuestDeletion,
    deletionStatus: createDeletionStatusReader(db),
    recordCounts,
    registeredDeletionStepIds: () => deletionRegistry.stepIds(),
    registerRoutes: (app) =>
      registerAdminRoutes(app, {
        access: adminAccess,
        garden: gardenState,
        guests: options.guests,
        presence: options.presence,
        recordCounts,
        runGuestDeletion: deletionRunner,
        deletionRecords: createDeletionRecordRepository(db),
        isAllowedOrigin: createOriginCheck(options.allowedOrigins),
        adminPageTemplate: options.adminPageTemplate,
        logger,
      }),
    runMaintenance,
    close() {
      if (timer !== null) clearInterval(timer);
      timer = null;
    },
  };
}
