/**
 * Puts U1, U3, U2 and U4 together (composition only; no rules live here).
 *
 * - U3 owns the C2 garden state and checks the wedding info (BR3.3); U1 reads
 *   C2 through a late-bound reader, because U3 needs U1's C1, C3 and C10 first.
 * - U4 is made after U3 with U1's C1 and C3 and U3's C2 and C6.
 * - U1's two C7 deletion steps and U4's step are registered with U3, and U4's
 *   C5 record-count column too; a refusal stops start-up.
 * - The registered step ids are logged as `deletion.steps_registered`, so each
 *   deploy can check the list (U3 infrastructure-design monitoring-design.md).
 * - U2 is made after U1: it gets C1 and U1's recovery code extras (never a shared
 *   contract), and U1 gets RECOVERY_HASH_SECRET and MAX_GUESTS.
 *
 * main.ts calls this for the real server; the U3 and U2 tests call it so they run
 * the same composition.
 */
import type { FastifyInstance } from 'fastify';
import { internalError } from '@contracts/common';
import type { GardenStateReader } from '@contracts/garden-state';
import { parseAssetCatalog } from '../../../units/u1-first-slice/domain/avatar-catalog';
import type { Clock } from '../../../units/u1-first-slice/server/clock';
import type { Database } from '../../../units/u1-first-slice/server/db/database';
import type { ServerLogger } from '../../../units/u1-first-slice/server/logger';
import {
  createU1ServerModule,
  type U1ServerModule,
} from '../../../units/u1-first-slice/server/u1-server-module';
import {
  createU2ServerModule,
  type U2ServerModule,
} from '../../../units/u2-guest-entry/server/u2-server-module';
import type { ScryptParams } from '../../../units/u3-admin-core/server/access/password';
import {
  createU3ServerModule,
  type U3ServerModule,
} from '../../../units/u3-admin-core/server/u3-server-module';
import {
  createU4ServerModule,
  type U4ServerModule,
} from '../../../units/u4-flowers-messages/server/u4-server-module';

export interface ComposeOptions {
  readonly db: Database;
  /** Parsed JSON of assets/asset-catalog.json. */
  readonly catalogJson: unknown;
  /** Wedding info variables (WEDDING_VENUE_NAME, INVITATION_URL, DELETION_CONTACT). */
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly allowedOrigins: readonly string[];
  readonly clientIpHashSecret: string;
  /** RECOVERY_HASH_SECRET: HMAC key for recovery codes and lock cookies (U2), 32+ bytes. */
  readonly recoveryHashSecret: string;
  /** MAX_GUESTS (U2 BR6.4); U1 defaults to 50. */
  readonly maxGuests?: number;
  /** Built index.html (guest page, with the boot placeholder). */
  readonly guestPageTemplate: string;
  /** Built admin.html. */
  readonly adminPageTemplate: string;
  readonly clock?: Clock;
  readonly logger?: ServerLogger;
  /** false turns every background timer off (tests). Default true. */
  readonly timers?: boolean;
  readonly passwordHashParams?: ScryptParams;
  readonly recordCountTimeoutMs?: number;
}

export interface ComposedServer {
  readonly u1: U1ServerModule;
  readonly u3: U3ServerModule;
  readonly u2: U2ServerModule;
  readonly u4: U4ServerModule;
  registerRoutes(app: FastifyInstance): Promise<void>;
  /** Stops timers and realtime connections. Does not close the database. */
  close(): void;
}

export async function composeServer(options: ComposeOptions): Promise<ComposedServer> {
  const catalog = parseAssetCatalog(options.catalogJson);
  if (!catalog.ok) throw new Error(`asset catalog: ${catalog.error.message}`);
  const timers = options.timers ?? true;
  const optional = <K extends keyof ComposeOptions>(key: K) =>
    options[key] === undefined ? {} : { [key]: options[key] };

  // U1 is made first, so it reads C2 through U3 once U3 exists.
  let u3: U3ServerModule | null = null;
  let u4: U4ServerModule | null = null;
  const gardenState: GardenStateReader = {
    getGardenState: async () =>
      u3 === null
        ? internalError('getGardenState before U3 started')
        : u3.gardenState.getGardenState(),
  };

  const u1 = createU1ServerModule({
    db: options.db,
    catalog: catalog.value,
    gardenState,
    allowedOrigins: options.allowedOrigins,
    clientIpHashSecret: options.clientIpHashSecret,
    recoveryHashSecret: options.recoveryHashSecret,
    pageTemplate: options.guestPageTemplate,
    ...optional('maxGuests'),
    ...optional('clock'),
    ...optional('logger'),
    ...(timers ? {} : { sweepIntervalMs: null }),
  });

  let u2: U2ServerModule;
  try {
    u2 = createU2ServerModule({
      db: options.db,
      identity: u1.identity,
      recoveryCodes: u1.recoveryCodes,
      gardenState,
      allowedOrigins: options.allowedOrigins,
      recoveryHashSecret: options.recoveryHashSecret,
      ...optional('clock'),
      ...optional('logger'),
    });
  } catch (error) {
    u1.close();
    throw error;
  }

  try {
    u3 = await createU3ServerModule({
      db: options.db,
      env: options.env,
      guests: u1.identity,
      channel: u1.channel,
      presence: u1.presence,
      allowedOrigins: options.allowedOrigins,
      adminPageTemplate: options.adminPageTemplate,
      ...optional('clock'),
      ...optional('logger'),
      ...optional('passwordHashParams'),
      ...optional('recordCountTimeoutMs'),
      ...(timers ? {} : { maintenanceIntervalMs: null }),
    });
    // U4 reads every flower at start (three tries); if it cannot, only its flowers are off.
    u4 = await createU4ServerModule({
      db: options.db,
      guests: u1.identity,
      gardenState: u3.gardenState,
      channel: u1.channel,
      adminAccess: u3.adminAccess,
      allowedOrigins: options.allowedOrigins,
      ...optional('clock'),
      ...optional('logger'),
    });
    for (const step of [...u1.deletionSteps, u4.deletionStep]) {
      const registered = u3.deletionRegistry.registerDeletionStep(step);
      if (!registered.ok) throw new Error(`deletion step ${step.id}: ${registered.error.code}`);
    }
    const column = u3.recordCounts.registerGuestRecordCount(u4.recordCount);
    if (!column.ok) throw new Error(`record count ${u4.recordCount.id}: ${column.error.code}`);
  } catch (error) {
    u1.close();
    u3?.close();
    u4?.close();
    throw error;
  }
  const ready = u3;
  const flowers = u4;
  options.logger?.info(
    { event: 'deletion.steps_registered', steps: ready.registeredDeletionStepIds() },
    'deletion steps registered',
  );

  return {
    u1,
    u3: ready,
    u2,
    u4: flowers,
    async registerRoutes(app) {
      await u1.registerRoutes(app);
      await ready.registerRoutes(app);
      await u2.registerRoutes(app);
      await flowers.registerRoutes(app);
    },
    close() {
      flowers.close();
      ready.close();
      u1.close();
    },
  };
}
