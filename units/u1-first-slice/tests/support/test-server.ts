import { readFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { fileURLToPath } from 'node:url';
import websocket from '@fastify/websocket';
import Fastify from 'fastify';
import { ok } from '@contracts/common';
import type { GardenState, GardenStateReader } from '@contracts/garden-state';
import { AVATAR_PRESETS } from '../../domain/avatar-options';
import { createU1ServerModule, type U1ServerModule } from '../../server/u1-server-module';
import { ManualClock } from './manual-clock';
import { loadLockedCatalog, loadRealCatalog, loadTestCatalog } from './test-catalog';
import { createTestDatabase, type TestDatabase } from './test-db';

/** The only origin the test server accepts (BR4.8). */
export const TEST_ORIGIN = 'https://garden.test';
/** Test-only HMAC key for client address hashing. Not a real secret. */
export const TEST_IP_HASH_SECRET = 'test-only-client-ip-hash-secret';
/** Test-only HMAC key for recovery codes (U2 BR3.2, 32+ bytes). Not a real secret. */
export const TEST_RECOVERY_HASH_SECRET = 'test-only-recovery-hash-secret-u1-0123456789';
export const PAGE_TEMPLATE_PATH = fileURLToPath(
  new URL('../../../../apps/web/index.html', import.meta.url),
);

export const TEST_GARDEN_STATE: GardenState = {
  mode: 'normal',
  photoUploadsOpen: false,
  modeChangedAt: null,
  undoableUntil: null,
  festivalEndedAt: null,
  weddingInfo: {
    weddingDate: '2027-02-27',
    venueName: '',
    invitationUrl: '',
    retentionUntil: '2028-02-27',
    deletionContact: '',
  },
};

export interface TestServer {
  readonly baseUrl: string;
  readonly wsUrl: string;
  readonly db: TestDatabase;
  readonly clock: ManualClock;
  readonly module: U1ServerModule;
  close(): Promise<void>;
}

export interface StartOptions {
  /**
   * 'with-avatars' (default) uses the test catalog; 'real' uses assets/asset-catalog.json;
   * 'locked' is the real catalog with no guest avatar approved (BR3.3).
   */
  catalog?: 'with-avatars' | 'real' | 'locked';
}

export async function startTestServer(options: StartOptions = {}): Promise<TestServer> {
  const db = await createTestDatabase();
  const clock = new ManualClock();
  const catalog =
    options.catalog === 'real'
      ? loadRealCatalog()
      : options.catalog === 'locked'
        ? loadLockedCatalog()
        : loadTestCatalog();
  const gardenState: GardenStateReader = {
    getGardenState: async () => ok(TEST_GARDEN_STATE),
  };
  const app = Fastify({ logger: false });
  await app.register(websocket);
  const module = createU1ServerModule({
    db,
    catalog,
    gardenState,
    weddingInfo: TEST_GARDEN_STATE.weddingInfo,
    allowedOrigins: [TEST_ORIGIN],
    clientIpHashSecret: TEST_IP_HASH_SECRET,
    recoveryHashSecret: TEST_RECOVERY_HASH_SECRET,
    pageTemplate: readFileSync(PAGE_TEMPLATE_PATH, 'utf8'),
    clock,
    sweepIntervalMs: null,
  });
  await module.registerRoutes(app);
  await app.listen({ host: '127.0.0.1', port: 0 });
  const address = app.server.address();
  if (address === null || typeof address === 'string') throw new Error('no test server address');
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    wsUrl: `ws://127.0.0.1:${address.port}/ws/garden`,
    db,
    clock,
    module,
    close: async () => {
      module.close();
      await app.close();
      await db.close();
    },
  };
}

export interface HttpResult {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  text: string;
  json: unknown;
}

/** Plain node:http request so tests control every header, including Origin. */
export function sendHttp(
  url: string,
  options: { method?: string; headers?: Record<string, string>; body?: string } = {},
): Promise<HttpResult> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      url,
      { method: options.method ?? 'GET', headers: options.headers },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json: unknown;
          try {
            json = text.length > 0 ? JSON.parse(text) : null;
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode ?? 0, headers: res.headers, text, json });
        });
        res.on('error', reject);
      },
    );
    req.on('error', reject);
    if (options.body !== undefined) req.write(options.body);
    req.end();
  });
}

export interface RegisterInput {
  nickname: unknown;
  presetId?: string;
  parts?: Record<string, unknown>;
  registrationKey?: string;
  /** null sends no Origin header. Defaults to TEST_ORIGIN. */
  origin?: string | null;
  headers?: Record<string, string>;
}

export interface RegisterResult extends HttpResult {
  /** `ourday_guest=<secret>` ready for a Cookie header, or null. */
  cookie: string | null;
  setCookie: string | null;
}

let keyCounter = 0;

export function newRegistrationKey(): string {
  keyCounter += 1;
  return `test-registration-key-${Date.now()}-${keyCounter}-abcdefghijklmnop`;
}

export async function registerGuest(
  server: TestServer,
  input: RegisterInput,
): Promise<RegisterResult> {
  const preset = AVATAR_PRESETS.find((p) => p.id === (input.presetId ?? 'preset-1'));
  const avatar = {
    presetId: input.presetId ?? 'preset-1',
    parts: input.parts ?? { ...(preset?.parts ?? {}) },
  };
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...(input.origin === null ? {} : { origin: input.origin ?? TEST_ORIGIN }),
    ...input.headers,
  };
  const result = await sendHttp(`${server.baseUrl}/api/guests`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      nickname: input.nickname,
      avatar,
      registrationKey: input.registrationKey ?? newRegistrationKey(),
    }),
  });
  const raw = result.headers['set-cookie'];
  const setCookie = Array.isArray(raw) ? (raw[0] ?? null) : (raw ?? null);
  const match = setCookie?.match(/^(ourday_guest=[^;]+)/);
  return { ...result, setCookie, cookie: match?.[1] ?? null };
}

/** Reads the JSON boot data the server embeds in the /garden page. */
export function readBoot(html: string): unknown {
  const match = html.match(
    /<script id="ourday-boot" type="application\/json">([\s\S]*?)<\/script>/,
  );
  if (!match?.[1]) throw new Error('boot data not found in page');
  return JSON.parse(match[1]);
}
