/**
 * U2's server slice in one object: the three recovery HTTP actions on top of
 * U1's C1 identity and recovery code extras. apps/web composes it after U1.
 */
import type { FastifyInstance } from 'fastify';
import type { GardenStateReader } from '@contracts/garden-state';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import type { Database } from './db/queryable';
import { createOriginCheck, registerRecoveryRoutes } from './http/recovery-routes';
import { createLockoutRepository } from './lockout-repository';
import {
  createRecoveryService,
  silentLogger,
  systemClock,
  type Clock,
  type RecoveryCodeIssuer,
  type RecoveryService,
  type ServerLogger,
} from './recovery-service';

/** BR3.2, BR5.1: RECOVERY_HASH_SECRET must be at least 32 bytes. */
export const MIN_RECOVERY_HASH_SECRET_BYTES = 32;

export interface U2ServerModuleOptions {
  readonly db: Database;
  /** C1 (U1). */
  readonly identity: GuestIdentityApi;
  /** U1's GuestIdentity-internal recovery code extras. */
  readonly recoveryCodes: RecoveryCodeIssuer;
  /** C2, read only (retention end for the lock cookie). */
  readonly gardenState: GardenStateReader;
  readonly allowedOrigins: readonly string[];
  readonly recoveryHashSecret: string;
  readonly clock?: Clock;
  readonly logger?: ServerLogger;
}

export interface U2ServerModule {
  readonly service: RecoveryService;
  registerRoutes(app: FastifyInstance): Promise<void>;
}

export function createU2ServerModule(options: U2ServerModuleOptions): U2ServerModule {
  if (Buffer.byteLength(options.recoveryHashSecret, 'utf8') < MIN_RECOVERY_HASH_SECRET_BYTES) {
    throw new Error(
      `RECOVERY_HASH_SECRET must be at least ${MIN_RECOVERY_HASH_SECRET_BYTES} bytes`,
    );
  }
  if (options.allowedOrigins.length === 0)
    throw new Error('at least one allowed origin is required');
  const clock = options.clock ?? systemClock;
  const logger = options.logger ?? silentLogger;
  const service = createRecoveryService({
    identity: options.identity,
    recoveryCodes: options.recoveryCodes,
    lockouts: createLockoutRepository(options.db),
    recoveryHashSecret: options.recoveryHashSecret,
    clock,
    logger,
  });
  const isAllowedOrigin = createOriginCheck(options.allowedOrigins);

  return {
    service,
    registerRoutes: (app) =>
      registerRecoveryRoutes(app, {
        service,
        isAllowedOrigin,
        gardenState: options.gardenState,
        logger,
      }),
  };
}
