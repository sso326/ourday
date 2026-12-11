/**
 * Puts U1 and U3 together (composition only; no rules live here).
 *
 * - U3 owns the C2 garden state and checks the wedding info (BR3.3); U1 reads
 *   C2 through a late-bound reader, because U3 needs U1's C1, C3 and C10 first.
 * - U1's two C7 deletion steps are registered with U3; a refusal stops start-up.
 * - The registered step ids are logged as `deletion.steps_registered`, so each
 *   deploy can check the list (U3 infrastructure-design monitoring-design.md).
 *
 * main.ts calls this for the real server; the U3 tests call it so they run the
 * same composition.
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
import type { ScryptParams } from '../../../units/u3-admin-core/server/access/password';
import {
  createU3ServerModule,
  type U3ServerModule,
} from '../../../units/u3-admin-core/server/u3-server-module';

export interface ComposeOptions {
  readonly db: Database;
  /** Parsed JSON of assets/asset-catalog.json. */
  readonly catalogJson: unknown;
  /** Wedding info variables (WEDDING_VENUE_NAME, INVITATION_URL, DELETION_CONTACT). */
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly allowedOrigins: readonly string[];
  readonly clientIpHashSecret: string;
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
    pageTemplate: options.guestPageTemplate,
    ...optional('clock'),
    ...optional('logger'),
    ...(timers ? {} : { sweepIntervalMs: null }),
  });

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
    for (const step of u1.deletionSteps) {
      const registered = u3.deletionRegistry.registerDeletionStep(step);
      if (!registered.ok) throw new Error(`deletion step ${step.id}: ${registered.error.code}`);
    }
  } catch (error) {
    u1.close();
    u3?.close();
    throw error;
  }
  const ready = u3;
  options.logger?.info(
    { event: 'deletion.steps_registered', steps: ready.registeredDeletionStepIds() },
    'deletion steps registered',
  );

  return {
    u1,
    u3: ready,
    async registerRoutes(app) {
      await u1.registerRoutes(app);
      await ready.registerRoutes(app);
    },
    close() {
      ready.close();
      u1.close();
    },
  };
}
