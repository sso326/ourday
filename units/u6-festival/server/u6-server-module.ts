/**
 * U6's server piece (Festival, celebration frame, venue screen). apps/web puts it together
 * after U5 with:
 * - C1 (guest access) for the guest frame,
 * - C2 reader and writer (U3) for the mode and the start,
 * - C3 (U1) to register the venue check,
 * - C6 (U3) for every admin route and the venue page,
 * - C8 (U4) and C9 (U5, or a reader that answers STORAGE_UNAVAILABLE when U5 is off),
 * - the environment values and a reader of the approved asset list (readiness),
 * - the built venue.html and the approved assets for its boot data.
 *
 * At start it fixes the readiness (one read, three retries; the server starts anyway,
 * project.md Mandated) and registers the venue check once (BR3.2). U6 keeps no data of
 * its own: the venue link is memory only, and it adds no table (infrastructure design).
 */
import type { FastifyInstance } from 'fastify';
import { err, type Result } from '@contracts/common';
import type { AdminAccessApi } from '@contracts/admin-access';
import type { GardenChannelApi, ChannelGrant } from '@contracts/garden-realtime';
import type { GardenRecordsReader } from '@contracts/garden-records-read';
import type { GardenStateReader, GardenStateWriter } from '@contracts/garden-state';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import type { PhotosReader } from '@contracts/photos-read';
import type { FestivalEnv, FestivalReadiness } from '../domain/readiness';
import { systemClock, type Clock } from './clock';
import { createFrameService } from './frame-service';
import { registerFestivalAdminRoutes } from './http/festival-admin-routes';
import { registerFestivalRoutes } from './http/festival-routes';
import { createOriginCheck } from './http/origin';
import { registerVenuePage, type VenueAsset } from './http/venue-page';
import { silentLogger, type ServerLogger } from './logger';
import { loadFestivalReadiness } from './readiness-loader';
import { createStartService } from './start-service';
import { createVenueLink, type VenueLink } from './venue-link';

export interface U6ServerModuleOptions {
  readonly guests: Pick<GuestIdentityApi, 'getGuestFromRequest'>;
  readonly gardenState: GardenStateReader & Pick<GardenStateWriter, 'changeMode'>;
  readonly channel: Pick<GardenChannelApi, 'registerChannelAuthorizer' | 'publish'>;
  readonly adminAccess: AdminAccessApi;
  readonly records: Pick<GardenRecordsReader, 'listVisibleFlowers'>;
  readonly photos: Pick<PhotosReader, 'listApprovedPhotos'>;
  readonly allowedOrigins: readonly string[];
  /** FLY_APP_NAME and NODE_ENV (BR5.2). */
  readonly env: FestivalEnv;
  /** Reads the approved asset list for the readiness (throws when it cannot). */
  readonly readCatalog: () => Promise<unknown>;
  /** The built venue.html; null when it is missing. */
  readonly venuePageTemplate: string | null;
  /** Approved catalog assets (id, path) for the venue page boot data. */
  readonly approvedAssets: readonly VenueAsset[];
  readonly clock?: Clock;
  readonly logger?: ServerLogger;
  /** The wait between readiness tries (tests record it instead of sleeping). */
  readonly wait?: (ms: number) => Promise<void>;
}

export interface U6ServerModule {
  readonly readiness: FestivalReadiness;
  readonly venueLink: VenueLink;
  registerRoutes(app: FastifyInstance): Promise<void>;
  close(): void;
}

/** The C3 venue check: an admin session is a venue screen; anything else is not (BR3.2). */
export function venueAuthorizer(adminAccess: AdminAccessApi) {
  return {
    role: 'venue' as const,
    async authorize(
      request: Parameters<AdminAccessApi['requireAdmin']>[0],
    ): Promise<Result<ChannelGrant>> {
      const admin = await adminAccess.requireAdmin(request);
      if (admin.ok) return { ok: true, value: { role: 'venue', guestId: null } };
      if (admin.error.retryable) return err(admin.error.code, 'admin check failed', true);
      return err('NOT_AUTHORIZED', 'not an admin session');
    },
  };
}

export async function createU6ServerModule(
  options: U6ServerModuleOptions,
): Promise<U6ServerModule> {
  const clock = options.clock ?? systemClock;
  const logger = options.logger ?? silentLogger;
  const readiness = await loadFestivalReadiness({
    env: options.env,
    readCatalog: options.readCatalog,
    logger,
    ...(options.wait === undefined ? {} : { wait: options.wait }),
  });
  const registered = options.channel.registerChannelAuthorizer(
    venueAuthorizer(options.adminAccess),
  );
  if (!registered.ok) throw new Error(`venue authorizer: ${registered.error.code}`);

  const frames = createFrameService({
    gardenState: options.gardenState,
    records: options.records,
    photos: options.photos,
    clock,
    logger,
  });
  const venueLink = createVenueLink({ clock, logger });
  const start = createStartService({
    readiness: () => readiness,
    gardenState: options.gardenState,
    logger,
  });
  const isAllowedOrigin = createOriginCheck(options.allowedOrigins);

  return {
    readiness,
    venueLink,
    async registerRoutes(app) {
      await registerFestivalRoutes(app, { guests: options.guests, frames, logger });
      await registerFestivalAdminRoutes(app, {
        channel: options.channel,
        adminAccess: options.adminAccess,
        gardenState: options.gardenState,
        frames,
        start,
        venueLink,
        readiness: () => readiness,
        isAllowedOrigin,
        clock,
        logger,
      });
      await registerVenuePage(app, {
        adminAccess: options.adminAccess,
        template: options.venuePageTemplate,
        assets: options.approvedAssets,
        logger,
      });
    },
    close() {
      // No timers or connections of its own: U1 owns the venue connections.
    },
  };
}
