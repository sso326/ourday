/**
 * OUR DAY server start (composition only). One Fastify program serves the guest
 * page, the admin page and APIs, the garden WebSocket and the built files
 * (infrastructure design). U1 to U7 are put together in compose.ts.
 *
 * Environment (values live in the hosting platform's secrets, never in the repo;
 * .env.example lists the names only):
 *   DATABASE_URL           Postgres connection string (required)
 *   CLIENT_IP_HASH_SECRET  HMAC key for client addresses, 16+ characters (required)
 *   RECOVERY_HASH_SECRET   HMAC key for recovery codes and lock cookies, 32+ bytes (required, U2)
 *   ALLOWED_ORIGINS        comma-separated origins allowed for writes; falls back to PUBLIC_ORIGIN
 *   HOST                   bind address, default 127.0.0.1 (only the container sets 0.0.0.0)
 *   PORT                   default 8080
 *   MAX_GUESTS             garden limit (U2 BR6.4); missing, not a number or below 1 -> 50
 *   WEDDING_VENUE_NAME, INVITATION_URL, DELETION_CONTACT   wedding info, checked by U3 (BR3.3)
 *   BUCKET_NAME, AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY
 *                          the private Tigris photo bucket (U5); all four or none
 *   AWS_REGION             Tigris region, default auto (U5)
 *   PHOTO_STORAGE          "memory" uses an in-memory photo store when none of the four
 *                          above is set (a developer's machine only). Otherwise, with the
 *                          four not all set, U5 starts off and the garden runs as usual.
 *   NODE_ENV               "production" (set by the Dockerfile for both Fly apps) marks a
 *                          deployed environment: PHOTO_STORAGE=memory is refused there and
 *                          U5 starts off (photo-storage-config.ts).
 *   FLY_APP_NAME           set by Fly.io; `ourday-preview` is preview, any other name is
 *                          production (U6 BR5.2: production starts the Festival only with
 *                          FES-001 to FES-003 approved). Unset with NODE_ENV not
 *                          production is development.
 */
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import websocket from '@fastify/websocket';
import Fastify, { type FastifyInstance } from 'fastify';
import { createPgDatabase } from '../../../units/u1-first-slice/server/db/database';
import { BOOT_PLACEHOLDER } from '../../../units/u1-first-slice/server/http/guest-routes';
import { parseAllowedOrigins } from '../../../units/u1-first-slice/server/http/origin';
import { errorFields } from '../../../units/u1-first-slice/server/logger';
import { MAX_FRAME_BYTES } from '../../../units/u1-first-slice/server/presence/garden-socket';
import { composeServer } from './compose';
import {
  photoStorageOf,
  readPhotoStorageConfig,
  type PhotoStorageConfig,
} from './photo-storage-config';

const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = 8080;
/** U2 BR6.4 default garden limit. */
const DEFAULT_MAX_GUESTS = 50;
const MIN_RECOVERY_HASH_SECRET_BYTES = 32;

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, 'public');

export interface ServerConfig {
  readonly databaseUrl: string;
  readonly clientIpHashSecret: string;
  readonly recoveryHashSecret: string;
  readonly maxGuests: number;
  readonly allowedOrigins: readonly string[];
  readonly host: string;
  readonly port: number;
  /** Wedding info variables; U3 checks them at start (BR3.3). */
  readonly weddingEnv: Readonly<Record<string, string | undefined>>;
  /** The U5 photo store choice (photo-storage-config.ts). */
  readonly photoStorage: PhotoStorageConfig;
}

/** Reads and checks the environment. Error messages name the variable, never its value. */
export function readConfig(env: NodeJS.ProcessEnv): ServerConfig {
  const required = (name: string) => {
    const value = env[name]?.trim();
    if (!value) throw new Error(`${name} is required`);
    return value;
  };
  const origins = env.ALLOWED_ORIGINS?.trim() || env.PUBLIC_ORIGIN?.trim();
  if (!origins) throw new Error('ALLOWED_ORIGINS or PUBLIC_ORIGIN is required');
  const port = env.PORT?.trim() ? Number(env.PORT) : DEFAULT_PORT;
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('PORT must be an integer from 1 to 65535');
  const recoveryHashSecret = required('RECOVERY_HASH_SECRET');
  if (Buffer.byteLength(recoveryHashSecret, 'utf8') < MIN_RECOVERY_HASH_SECRET_BYTES)
    throw new Error(
      `RECOVERY_HASH_SECRET must be at least ${MIN_RECOVERY_HASH_SECRET_BYTES} bytes`,
    );
  const maxGuestsRaw = env.MAX_GUESTS?.trim();
  const maxGuestsValue = maxGuestsRaw ? Number(maxGuestsRaw) : Number.NaN;
  const maxGuests =
    Number.isInteger(maxGuestsValue) && maxGuestsValue >= 1 ? maxGuestsValue : DEFAULT_MAX_GUESTS;

  return {
    databaseUrl: required('DATABASE_URL'),
    clientIpHashSecret: required('CLIENT_IP_HASH_SECRET'),
    recoveryHashSecret,
    maxGuests,
    allowedOrigins: parseAllowedOrigins(origins),
    host: env.HOST?.trim() || DEFAULT_HOST,
    port,
    weddingEnv: {
      WEDDING_VENUE_NAME: env.WEDDING_VENUE_NAME,
      INVITATION_URL: env.INVITATION_URL,
      DELETION_CONTACT: env.DELETION_CONTACT,
    },
    photoStorage: readPhotoStorageConfig(env),
  };
}

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
};
const HASHED_FILE = /-[A-Za-z0-9_-]{8,}\.(js|css)$/;

/** Serves dist/public/assets (built bundles and approved asset files only). */
function registerStaticFiles(app: FastifyInstance): void {
  const assetsRoot = resolve(publicDir, 'assets');
  app.get('/assets/*', async (request, reply) => {
    const raw = (request.params as { '*'?: string })['*'] ?? '';
    let relative: string;
    try {
      relative = decodeURIComponent(raw);
    } catch {
      return reply.code(404).send();
    }
    const target = resolve(assetsRoot, relative);
    const type = CONTENT_TYPES[extname(target).toLowerCase()];
    if (!target.startsWith(assetsRoot + sep) || relative.includes('\0') || !type)
      return reply.code(404).send();
    let body: Buffer;
    try {
      body = await readFile(target);
    } catch (error) {
      const code = (error as { code?: unknown }).code;
      if (code === 'ENOENT' || code === 'EISDIR' || code === 'ENOTDIR')
        return reply.code(404).send();
      request.log.error(
        { event: 'static.read_failed', ...errorFields(error) },
        'static file read failed',
      );
      return reply.code(500).send();
    }
    return reply
      .header('content-type', type)
      .header('x-content-type-options', 'nosniff')
      .header(
        'cache-control',
        HASHED_FILE.test(target) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
      )
      .send(body);
  });
}

async function main(): Promise<void> {
  const config = readConfig(process.env);

  const catalogJson: unknown = JSON.parse(await readFile(join(here, 'asset-catalog.json'), 'utf8'));
  const pageTemplate = await readFile(join(publicDir, 'index.html'), 'utf8');
  if (!pageTemplate.includes(BOOT_PLACEHOLDER))
    throw new Error('built index.html has no boot placeholder');
  const adminPageTemplate = await readFile(join(publicDir, 'admin.html'), 'utf8');
  // The venue screen page (U6); served only on /admin/venue after the admin check.
  const venuePageTemplate = await readFile(join(publicDir, 'venue.html'), 'utf8');

  const app = Fastify({
    logger: {
      level: 'info',
      // No client addresses, headers or query strings in logs (monitoring design).
      serializers: {
        req: (req: { method: string; url: string }) => ({
          method: req.method,
          url: req.url.split('?')[0] ?? '',
        }),
      },
    },
  });
  await app.register(websocket, { options: { maxPayload: MAX_FRAME_BYTES } });

  const db = createPgDatabase({ connectionString: config.databaseUrl, logger: app.log });
  // No store (or the memory store refused when deployed): U5 starts off and logs
  // photos.storage_unconfigured with the reason.
  const photos = photoStorageOf(config.photoStorage);
  // Throws when the wedding info is invalid or the garden settings cannot be
  // read (BR2.7, BR3.3): the server does not start then.
  let composed;
  try {
    composed = await composeServer({
      db,
      catalogJson,
      env: config.weddingEnv,
      allowedOrigins: config.allowedOrigins,
      clientIpHashSecret: config.clientIpHashSecret,
      recoveryHashSecret: config.recoveryHashSecret,
      maxGuests: config.maxGuests,
      guestPageTemplate: pageTemplate,
      adminPageTemplate,
      logger: app.log,
      photoStorage: photos.storage,
      ...(photos.offReason ? { photoStorageOffReason: photos.offReason } : {}),
      // U6 reads the approved asset list again at start (retries inside U6); a failed
      // read only blocks the production Festival start.
      festival: {
        env: { FLY_APP_NAME: process.env.FLY_APP_NAME, NODE_ENV: process.env.NODE_ENV },
        readCatalog: async () =>
          JSON.parse(await readFile(join(here, 'asset-catalog.json'), 'utf8')) as unknown,
        venuePageTemplate,
      },
      // U7 reads the retention date at start (retries inside U7); if it cannot, the server
      // starts with the retention guard open and reads again later.
      retention: {},
    });
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
  const server = composed;

  // Process health only: checking the database here would keep a sleeping free-tier database awake.
  app.get('/healthz', async (_request, reply) =>
    reply.header('cache-control', 'no-store').send({ status: 'ok' }),
  );
  registerStaticFiles(app);
  await server.registerRoutes(app);

  let stopping = false;
  const stop = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    app.log.info({ event: 'server.stopping', signal }, 'stopping');
    server.close();
    try {
      await app.close();
      await db.close();
    } catch (error) {
      app.log.error({ event: 'server.stop_failed', ...errorFields(error) }, 'stop failed');
      process.exitCode = 1;
    }
  };
  process.once('SIGTERM', () => void stop('SIGTERM'));
  process.once('SIGINT', () => void stop('SIGINT'));

  await app.listen({ host: config.host, port: config.port });
}

main().catch((error: unknown) => {
  // Config and start-up errors carry no secret values (see readConfig).
  console.error(
    `OUR DAY server failed to start: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
});
