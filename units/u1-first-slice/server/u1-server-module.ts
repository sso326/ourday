/**
 * U1's server slice in one object: routes, realtime, authorizers, deletion steps,
 * and the C1, C3 (channel access) and C10 implementations. apps/web composes it.
 * U2 additions ([Q5] A): the recovery code key and the guest limit are options,
 * and `recoveryCodes` is handed to U2 by apps/web.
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
import { registerGuestRoutes, type UnavailableWeddingInfo } from './http/guest-routes';
import { createDeletionSteps } from './identity/deletion-steps';
import {
  createGuestIdentity,
  createRecoveryCodes,
  type RecoveryCodes,
} from './identity/guest-identity';
import { createGuestRepository } from './identity/guest-repository';
import { createRegistrationService } from './identity/registration-service';
import { createThrottleRepository } from './identity/throttle-repository';
import { errorFields, silentLogger, type ServerLogger } from './logger';
import { createAuthorizerRegistry } from './presence/authorizers';
import { registerGardenSocket } from './presence/garden-socket';
import { DEFAULT_MAX_GUESTS, PresenceHub } from './presence/presence-hub';

/** How often silent connections are looked for. 5 s keeps "gone within 30 s" (BR5.9). */
export const DEFAULT_SWEEP_INTERVAL_MS = 5_000;
const MAINTENANCE_INTERVAL_MS = 60_000;
/** U2 BR3.2: RECOVERY_HASH_SECRET must be at least 32 bytes. */
export const MIN_RECOVERY_HASH_SECRET_BYTES = 32;

export type { RecoveryCodes };

export interface U1ServerModuleOptions {
  readonly db: Database;
  readonly catalog: AssetCatalog;
  /** C2 reader. Until U3 lands, apps/web supplies a fixed normal-mode state. */
  readonly gardenState: GardenStateReader;
  /** Public wedding configuration, available even when C2 cannot be read. */
  readonly weddingInfo: UnavailableWeddingInfo;
  readonly allowedOrigins: readonly string[];
  readonly clientIpHashSecret: string;
  /** HMAC key for recovery codes (U2 BR3.2). Fewer than 32 bytes stops start-up. */
  readonly recoveryHashSecret: string;
  /** U2 BR6.1/BR6.4: most guests in the garden at once (default 50). */
  readonly maxGuests?: number;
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
  /** GuestIdentity-internal recovery code extras, handed to U2 only (not a shared contract). */
  readonly recoveryCodes: RecoveryCodes;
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
  if (Buffer.byteLength(options.recoveryHashSecret, 'utf8') < MIN_RECOVERY_HASH_SECRET_BYTES) {
    throw new Error(
      `RECOVERY_HASH_SECRET must be at least ${MIN_RECOVERY_HASH_SECRET_BYTES} bytes`,
    );
  }
  const maxGuests = options.maxGuests ?? DEFAULT_MAX_GUESTS;
  if (!Number.isInteger(maxGuests) || maxGuests < 1)
    throw new Error('maxGuests must be a whole number of at least 1');

  const clock = options.clock ?? systemClock;
  const logger = options.logger ?? silentLogger;
  const isAllowedOrigin = createOriginCheck(options.allowedOrigins);
  const availability = buildAvatarAvailability(options.catalog);
  // A folder entry keeps its file list, so the browser draws only the files the catalog lists.
  const approvedAssets = options.catalog.assets
    .filter((a) => a.status === 'approved')
    .map((a) =>
      a.files ? { id: a.id, path: a.path, files: a.files } : { id: a.id, path: a.path },
    );

  const identityDeps = {
    db: options.db,
    clock,
    gardenState: options.gardenState,
    recoveryHashSecret: options.recoveryHashSecret,
  };
  const identity = createGuestIdentity(identityDeps);
  const recoveryCodes = createRecoveryCodes(identityDeps);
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
    maxGuests,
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
    recoveryCodes,
    channel,
    presence: { getPresenceSnapshot: () => hub.getPresenceSnapshot() },
    deletionSteps,
    hub,
    async registerRoutes(app) {
      await registerGuestRoutes(app, {
        identity,
        registration,
        guests: createGuestRepository(options.db),
        isAllowedOrigin,
        onAvatarUpdated: (guest) => hub.updateAvatar(guest),
        gardenState: options.gardenState,
        weddingInfo: options.weddingInfo,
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
