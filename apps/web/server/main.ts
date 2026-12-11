/**
 * OUR DAY server start (composition only). One Fastify program serves the guest
 * page, the API, the garden WebSocket and the built files (infrastructure design).
 *
 * Environment (values live in the hosting platform's secrets, never in the repo):
 *   DATABASE_URL           Postgres connection string (required)
 *   CLIENT_IP_HASH_SECRET  HMAC key for client addresses, 16+ characters (required)
 *   ALLOWED_ORIGINS        comma-separated origins allowed to register; falls back to PUBLIC_ORIGIN
 *   HOST                   bind address, default 127.0.0.1 (only the container sets 0.0.0.0)
 *   PORT                   default 8080
 *   WEDDING_VENUE_NAME, INVITATION_URL, DELETION_CONTACT   wedding info (Unresolved; may be empty)
 */
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import websocket from '@fastify/websocket';
import Fastify, { type FastifyInstance } from 'fastify';
import { ok } from '@contracts/common';
import {
  gardenStateSchema,
  type GardenState,
  type GardenStateReader,
} from '@contracts/garden-state';
import { parseAssetCatalog } from '../../../units/u1-first-slice/domain/avatar-catalog';
import { createPgDatabase } from '../../../units/u1-first-slice/server/db/database';
import { BOOT_PLACEHOLDER } from '../../../units/u1-first-slice/server/http/guest-routes';
import { parseAllowedOrigins } from '../../../units/u1-first-slice/server/http/origin';
import { errorFields } from '../../../units/u1-first-slice/server/logger';
import { MAX_FRAME_BYTES } from '../../../units/u1-first-slice/server/presence/garden-socket';
import { createU1ServerModule } from '../../../units/u1-first-slice/server/u1-server-module';

const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = 8080;
const WEDDING_DATE = '2027-02-27';
const RETENTION_UNTIL = '2028-02-27';

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, 'public');

export interface ServerConfig {
  readonly databaseUrl: string;
  readonly clientIpHashSecret: string;
  readonly allowedOrigins: readonly string[];
  readonly host: string;
  readonly port: number;
  readonly gardenState: GardenState;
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

  const gardenState = gardenStateSchema.safeParse({
    mode: 'normal',
    photoUploadsOpen: false,
    modeChangedAt: null,
    undoableUntil: null,
    festivalEndedAt: null,
    weddingInfo: {
      weddingDate: WEDDING_DATE,
      venueName: env.WEDDING_VENUE_NAME?.trim() ?? '',
      invitationUrl: env.INVITATION_URL?.trim() ?? '',
      retentionUntil: RETENTION_UNTIL,
      deletionContact: env.DELETION_CONTACT?.trim() ?? '',
    },
  });
  if (!gardenState.success) throw new Error('wedding info variables are invalid');

  return {
    databaseUrl: required('DATABASE_URL'),
    clientIpHashSecret: required('CLIENT_IP_HASH_SECRET'),
    allowedOrigins: parseAllowedOrigins(origins),
    host: env.HOST?.trim() || DEFAULT_HOST,
    port,
    gardenState: gardenState.data,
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

  const catalog = parseAssetCatalog(
    JSON.parse(await readFile(join(here, 'asset-catalog.json'), 'utf8')),
  );
  if (!catalog.ok) throw new Error(`asset catalog: ${catalog.error.message}`);
  const pageTemplate = await readFile(join(publicDir, 'index.html'), 'utf8');
  if (!pageTemplate.includes(BOOT_PLACEHOLDER))
    throw new Error('built index.html has no boot placeholder');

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
  const gardenState: GardenStateReader = { getGardenState: async () => ok(config.gardenState) };
  const u1 = createU1ServerModule({
    db,
    catalog: catalog.value,
    gardenState,
    allowedOrigins: config.allowedOrigins,
    clientIpHashSecret: config.clientIpHashSecret,
    pageTemplate,
    logger: app.log,
  });

  // Process health only: checking the database here would keep a sleeping free-tier database awake.
  app.get('/healthz', async (_request, reply) =>
    reply.header('cache-control', 'no-store').send({ status: 'ok' }),
  );
  registerStaticFiles(app);
  await u1.registerRoutes(app);

  let stopping = false;
  const stop = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    app.log.info({ event: 'server.stopping', signal }, 'stopping');
    u1.close();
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
