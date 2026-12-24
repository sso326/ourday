/**
 * Puts U1, U3, U2, U4, U5, U6 and U7 together (composition only; no rules live here).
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
 * - U5 is made after U4 with U1's C1 and U3's C2 (reader and photo-upload switch) and
 *   C6, and the photo store from `photoStorage`. Its C7 step (photos.photos, order 50)
 *   and C5 column (사진) are registered with U3 like U4's. `photoStorage: null` puts
 *   U5 together off (no store configured); leaving `photoStorage` out does not
 *   compose U5 at all, which is what the U1 to U4 test servers do.
 * - U6 is made after U5 with U1's C1 and C3, U3's C2 (reader and writer) and C6, U4's
 *   C8 and U5's C9 (a reader answering STORAGE_UNAVAILABLE when U5 is off or left out).
 *   It registers the venue check on C3. Leaving `festival` out does not compose U6 at
 *   all, which is what the U1 to U5 test servers do (the U2 test registers its own venue
 *   check).
 * - U7 is made after U6 with U1's C1 (listGuests), U3's C2 reader, C6, C7 run and status
 *   read, U4's C8 count and U5's C9 count (a reader answering 0 when U5 is left out), and
 *   the catalog entries approved for memory. Its retention guard is added before every
 *   other route. Leaving `retention` out does not compose U7 at all, which is what the U1
 *   to U6 test servers do.
 *
 * main.ts calls this for the real server; the U3 and U2 tests call it so they run
 * the same composition.
 */
import type { FastifyInstance } from 'fastify';
import { err, internalError, ok } from '@contracts/common';
import type { GardenStateReader } from '@contracts/garden-state';
import type { PhotosReader } from '@contracts/photos-read';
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
import { readWeddingInfo } from '../../../units/u3-admin-core/domain/wedding-info';
import type { ScryptParams } from '../../../units/u3-admin-core/server/access/password';
import {
  createU3ServerModule,
  type U3ServerModule,
} from '../../../units/u3-admin-core/server/u3-server-module';
import {
  createU4ServerModule,
  type U4ServerModule,
} from '../../../units/u4-flowers-messages/server/u4-server-module';
import type { PhotoStorage } from '../../../units/u5-photos/server/storage/photo-storage';
import {
  createU5ServerModule,
  type U5ServerModule,
} from '../../../units/u5-photos/server/u5-server-module';
import type { FestivalEnv } from '../../../units/u6-festival/domain/readiness';
import {
  createU6ServerModule,
  type U6ServerModule,
} from '../../../units/u6-festival/server/u6-server-module';
import { memoryAssetsOf } from '../../../units/u7-memory-garden/server/memory-assets';
import {
  createU7ServerModule,
  type U7ServerModule,
} from '../../../units/u7-memory-garden/server/u7-server-module';

/** C9 while U5 is off or left out: the frame then runs with messages only. */
const photosOff: Pick<PhotosReader, 'listApprovedPhotos'> = {
  listApprovedPhotos: async () => err('STORAGE_UNAVAILABLE', 'photos are off', true),
};

/** C9 counts while U5 is left out: there are no photo rows, so every guest has 0. */
const noPhotoCounts: Pick<PhotosReader, 'countPhotosByGuest'> = {
  countPhotosByGuest: async (guestIds) => ok(Object.fromEntries(guestIds.map((id) => [id, 0]))),
};

export interface RetentionComposeOptions {
  /** Wait between retention window reads at start (tests record it). */
  readonly wait?: (ms: number) => Promise<void>;
}

export interface FestivalComposeOptions {
  /** FLY_APP_NAME and NODE_ENV (U6 BR5.2). Default: development. */
  readonly env?: FestivalEnv;
  /** Reads the approved asset list for the readiness. Default: answers `catalogJson`. */
  readonly readCatalog?: () => Promise<unknown>;
  /** The built venue.html; null or left out answers 503 on /admin/venue. */
  readonly venuePageTemplate?: string | null;
  /** Wait between readiness tries (tests record it). */
  readonly wait?: (ms: number) => Promise<void>;
}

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
  /**
   * The U5 photo store (Tigris, or memory on a developer's machine and in tests).
   * null composes U5 off; undefined leaves U5 out (U1 to U4 test servers).
   */
  readonly photoStorage?: PhotoStorage | null;
  /** Why `photoStorage` is null (photo-storage-config.ts); U5 logs it with storage_unconfigured. */
  readonly photoStorageOffReason?: string;
  /** U6 (Festival, venue screen). Left out, U6 is not composed (U1 to U5 test servers). */
  readonly festival?: FestivalComposeOptions;
  /** U7 (retention guard, delete-all). Left out, U7 is not composed (U1 to U6 test servers). */
  readonly retention?: RetentionComposeOptions;
}

export interface ComposedServer {
  readonly u1: U1ServerModule;
  readonly u3: U3ServerModule;
  readonly u2: U2ServerModule;
  readonly u4: U4ServerModule;
  /** null when ComposeOptions.photoStorage was left out. */
  readonly u5: U5ServerModule | null;
  /** null when ComposeOptions.festival was left out. */
  readonly u6: U6ServerModule | null;
  /** null when ComposeOptions.retention was left out. */
  readonly u7: U7ServerModule | null;
  registerRoutes(app: FastifyInstance): Promise<void>;
  /** Stops timers and realtime connections. Does not close the database. */
  close(): void;
}

export async function composeServer(options: ComposeOptions): Promise<ComposedServer> {
  const catalog = parseAssetCatalog(options.catalogJson);
  if (!catalog.ok) throw new Error(`asset catalog: ${catalog.error.message}`);
  // G8 must show public wedding details even when the C2 reader/DB is unavailable.
  const weddingInfo = readWeddingInfo(options.env);
  if (!weddingInfo.ok) throw new Error(weddingInfo.error.message);
  const timers = options.timers ?? true;
  const optional = <K extends keyof ComposeOptions>(key: K) =>
    options[key] === undefined ? {} : { [key]: options[key] };

  // U1 is made first, so it reads C2 through U3 once U3 exists.
  let u3: U3ServerModule | null = null;
  let u4: U4ServerModule | null = null;
  let u5: U5ServerModule | null = null;
  let u6: U6ServerModule | null = null;
  let u7: U7ServerModule | null = null;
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
    weddingInfo: weddingInfo.value,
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
    // U5 reads nothing at start; with no store it is put together off.
    if (options.photoStorage !== undefined) {
      u5 = createU5ServerModule({
        db: options.db,
        guests: u1.identity,
        gardenState: u3.gardenState,
        adminAccess: u3.adminAccess,
        storage: options.photoStorage,
        ...(options.photoStorageOffReason === undefined
          ? {}
          : { storageOffReason: options.photoStorageOffReason }),
        allowedOrigins: options.allowedOrigins,
        ...optional('clock'),
        ...optional('logger'),
      });
    }
    // U6 reads the approved asset list at start (three retries); if it cannot, only the
    // production Festival start is blocked.
    if (options.festival !== undefined) {
      const festival = options.festival;
      u6 = await createU6ServerModule({
        guests: u1.identity,
        gardenState: u3.gardenState,
        channel: u1.channel,
        adminAccess: u3.adminAccess,
        records: u4.recordsRead,
        photos: u5?.photosRead ?? photosOff,
        allowedOrigins: options.allowedOrigins,
        env: festival.env ?? {},
        readCatalog: festival.readCatalog ?? (async () => options.catalogJson),
        venuePageTemplate: festival.venuePageTemplate ?? null,
        approvedAssets: catalog.value.assets
          .filter((a) => a.status === 'approved')
          .map((a) =>
            a.files ? { id: a.id, path: a.path, files: a.files } : { id: a.id, path: a.path },
          ),
        ...(festival.wait === undefined ? {} : { wait: festival.wait }),
        ...optional('clock'),
        ...optional('logger'),
      });
    }
    // U7 reads the retention date at start (three retries); if it cannot, the server starts
    // with the guard open and reads again later (U1's credentials still expire on the day).
    if (options.retention !== undefined) {
      const retention = options.retention;
      u7 = await createU7ServerModule({
        guests: u1.identity,
        gardenState: u3.gardenState,
        adminAccess: u3.adminAccess,
        runGuestDeletion: u3.runGuestDeletion,
        deletionStatus: u3.deletionStatus,
        records: u4.recordsRead,
        photos: u5?.photosRead ?? noPhotoCounts,
        allowedOrigins: options.allowedOrigins,
        memoryAssets: memoryAssetsOf(options.catalogJson),
        ...(retention.wait === undefined ? {} : { wait: retention.wait }),
        ...optional('clock'),
        ...optional('logger'),
      });
    }
    const steps = [...u1.deletionSteps, u4.deletionStep, ...(u5 ? [u5.deletionStep] : [])];
    for (const step of steps) {
      const registered = u3.deletionRegistry.registerDeletionStep(step);
      if (!registered.ok) throw new Error(`deletion step ${step.id}: ${registered.error.code}`);
    }
    for (const count of [u4.recordCount, ...(u5 ? [u5.recordCount] : [])]) {
      const column = u3.recordCounts.registerGuestRecordCount(count);
      if (!column.ok) throw new Error(`record count ${count.id}: ${column.error.code}`);
    }
  } catch (error) {
    u1.close();
    u3?.close();
    u4?.close();
    u5?.close();
    u6?.close();
    u7?.close();
    throw error;
  }
  const ready = u3;
  const flowers = u4;
  const photos = u5;
  const festival = u6;
  const retention = u7;
  options.logger?.info(
    { event: 'deletion.steps_registered', steps: ready.registeredDeletionStepIds() },
    'deletion steps registered',
  );

  return {
    u1,
    u3: ready,
    u2,
    u4: flowers,
    u5: photos,
    u6: festival,
    u7: retention,
    async registerRoutes(app) {
      // The retention guard goes first, so after the retention end it answers before any
      // guest route (U7 BR4.6); U7's own admin routes go last.
      await retention?.registerGuard(app);
      await u1.registerRoutes(app);
      await ready.registerRoutes(app);
      await u2.registerRoutes(app);
      await flowers.registerRoutes(app);
      await photos?.registerRoutes(app);
      await festival?.registerRoutes(app);
      await retention?.registerRoutes(app);
    },
    close() {
      retention?.close();
      festival?.close();
      photos?.close();
      flowers.close();
      ready.close();
      u1.close();
    },
  };
}
