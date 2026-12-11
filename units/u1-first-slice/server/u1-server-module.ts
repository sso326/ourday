/**
 * U1's server slice in one object: routes, realtime, authorizers, deletion steps,
 * and the C1, C3 (channel access) and C10 implementations. apps/web composes it.
 */
import type { FastifyInstance } from 'fastify';
import type { GardenChannelApi } from '@contracts/garden-realtime';
import type { GardenStateReader } from '@contracts/garden-state';
import type { DeletionStep } from '@contracts/guest-deletion';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import type { PresenceReader } from '@contracts/presence-read';
import { buildAvatarAvailability, type AssetCatalog } from '../domain/avatar-catalog';
import { GARDEN_MAP } from '../domain/garden-map';
import { DEFAULT_MOVE_GUARD_CONFIG } from '../domain/move-guard';
import { systemClock, type Clock } from './clock';
import type { Database } from './db/database';
import { createOriginCheck } from './http/origin';
import { registerGuestRoutes } from './http/guest-routes';
import { createDeletionSteps } from './identity/deletion-steps';
import { createGuestIdentity } from './identity/guest-identity';
import { createGuestRepository } from './identity/guest-repository';
import { createRegistrationService } from './identity/registration-service';
import { createThrottleRepository } from './identity/throttle-repository';
import { errorFields, silentLogger, type ServerLogger } from './logger';
import { createAuthorizerRegistry } from './presence/authorizers';
import { registerGardenSocket } from './presence/garden-socket';
import { PresenceHub } from './presence/presence-hub';

/** How often silent connections are looked for. 5 s keeps "gone within 30 s" (BR5.9). */
export const DEFAULT_SWEEP_INTERVAL_MS = 5_000;
const MAINTENANCE_INTERVAL_MS = 60_000;

export interface U1ServerModuleOptions {
  readonly db: Database;
  readonly catalog: AssetCatalog;
  /** C2 reader. Until U3 lands, apps/web supplies a fixed normal-mode state. */
  readonly gardenState: GardenStateReader;
  readonly allowedOrigins: readonly string[];
  readonly clientIpHashSecret: string;
  /** apps/web index.html (built), with the boot placeholder. */
  readonly pageTemplate: string;
  readonly clock?: Clock;
  readonly logger?: ServerLogger;
  /** null turns off the timers (tests call hub.sweep() directly). */
  readonly sweepIntervalMs?: number | null;
  /** BR5.6 configurable limit (default 10). */
  readonly maxMovesPerSecond?: number;
}

export interface U1ServerModule {
  readonly identity: GuestIdentityApi;
  readonly channel: GardenChannelApi;
  readonly presence: PresenceReader;
  /** C7 steps, in order; registered with U3's registry at composition. */
  readonly deletionSteps: readonly DeletionStep[];
  readonly hub: PresenceHub;
  registerRoutes(app: FastifyInstance): Promise<void>;
  /** Stops timers and closes realtime connections. Does not close the database. */
  close(): void;
}

export function createU1ServerModule(options: U1ServerModuleOptions): U1ServerModule {
  if (options.clientIpHashSecret.length < 16) {
    throw new Error('CLIENT_IP_HASH_SECRET must be at least 16 characters');
  }
  if (options.allowedOrigins.length === 0)
    throw new Error('at least one allowed origin is required');

  const clock = options.clock ?? systemClock;
  const logger = options.logger ?? silentLogger;
  const isAllowedOrigin = createOriginCheck(options.allowedOrigins);
  const availability = buildAvatarAvailability(options.catalog);
  const approvedAssets = options.catalog.assets
    .filter((a) => a.status === 'approved')
    .map((a) => ({ id: a.id, path: a.path }));

  const identity = createGuestIdentity({ db: options.db, clock, gardenState: options.gardenState });
  const registration = createRegistrationService({
    db: options.db,
    clock,
    gardenState: options.gardenState,
    isAllowedOrigin,
    clientIpHashSecret: options.clientIpHashSecret,
    availability: () => availability,
    logger,
  });
  const hub = new PresenceHub({
    clock,
    map: GARDEN_MAP,
    logger,
    moveGuard: {
      ...DEFAULT_MOVE_GUARD_CONFIG,
      maxMovesPerSecond: options.maxMovesPerSecond ?? DEFAULT_MOVE_GUARD_CONFIG.maxMovesPerSecond,
    },
  });
  const authorizers = createAuthorizerRegistry(identity);
  const channel: GardenChannelApi = {
    registerChannelAuthorizer: (authorizer) => authorizers.register(authorizer),
    disconnectGuest: (guestId, reason) => hub.disconnectGuest(guestId, reason),
    // C3 publish for the data-owning Units (U3 gardenStateChanged, later U4).
    publish: (type, payload) => hub.publish(type, payload),
  };
  const deletionSteps = createDeletionSteps({
    db: options.db,
    clock,
    channel: {
      disconnectGuest: (guestId, reason) => hub.disconnectGuest(guestId, reason),
      disconnectAllGuests: (reason) => hub.disconnectAllGuests(reason),
    },
    logger,
  });

  const timers: NodeJS.Timeout[] = [];
  const interval =
    options.sweepIntervalMs === undefined ? DEFAULT_SWEEP_INTERVAL_MS : options.sweepIntervalMs;
  if (interval !== null) {
    timers.push(setInterval(() => hub.sweep(), interval));
    timers.push(
      setInterval(() => {
        const now = clock.now();
        // Forget 10-minute registration keys and finished throttle windows (BR4.3, BR4.4).
        Promise.all([
          createGuestRepository(options.db).clearExpiredRegistrationKeys(now),
          createThrottleRepository(options.db).purgeExpired(now),
        ]).catch((error: unknown) => {
          logger.warn(
            { event: 'identity.maintenance_failed', ...errorFields(error) },
            'maintenance failed',
          );
        });
      }, MAINTENANCE_INTERVAL_MS),
    );
    for (const timer of timers) timer.unref();
  }

  return {
    identity,
    channel,
    presence: { getPresenceSnapshot: () => hub.getPresenceSnapshot() },
    deletionSteps,
    hub,
    async registerRoutes(app) {
      await registerGuestRoutes(app, {
        identity,
        registration,
        gardenState: options.gardenState,
        availability,
        assets: approvedAssets,
        pageTemplate: options.pageTemplate,
        logger,
      });
      registerGardenSocket(app, {
        hub,
        authorizers,
        gardenState: options.gardenState,
        isAllowedOrigin,
        logger,
      });
    },
    close() {
      for (const timer of timers) clearInterval(timer);
      hub.closeAll();
    },
  };
}
