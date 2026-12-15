/**
 * U1+U3+U2+U4 test server built with the real apps/web composition (compose.ts).
 * Listens on 127.0.0.1, port 0 (NFR6). Each test file starts and closes its own.
 * The asset catalog is the real assets/asset-catalog.json (unit-test-instructions).
 */
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { fileURLToPath } from 'node:url';
import websocket from '@fastify/websocket';
import Fastify from 'fastify';
import { createAdminAccount } from './admin-account-command';
import { composeServer, type ComposedServer } from './app-composition';
import { createCapturingLogger, type CapturingLogger, type LogLine } from './capturing-logger';
import { ManualClock } from './manual-clock';
import { createTestDatabase, type TestDatabase } from './test-db';

/** The only origin the test server accepts. */
export const TEST_ORIGIN = 'https://garden.test';
/** An origin that is not allowed. */
export const OTHER_ORIGIN = 'https://elsewhere.test';
/** Test-only HMAC key for client address hashing. Not a real secret. */
export const TEST_IP_HASH_SECRET = 'test-only-client-ip-hash-secret';
/** Test-only HMAC key for recovery codes (U2, 32+ bytes). Not a real secret. */
export const TEST_RECOVERY_HASH_SECRET = 'test-only-recovery-hash-secret-u4-0123456789';
/** Low scrypt cost so admin logins in tests are fast. */
export const TEST_HASH_PARAMS = { N: 1024, r: 8, p: 1, keyLength: 32 } as const;

const fromRoot = (path: string) => fileURLToPath(new URL(`../../../../${path}`, import.meta.url));

const GUEST_PAGE_TEMPLATE = readFileSync(fromRoot('apps/web/index.html'), 'utf8');
/** Stand-in for the built admin.html (the real one is built by Vite). */
const TEST_ADMIN_PAGE =
  '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>OUR DAY 관리</title></head>' +
  '<body><div id="admin-root"></div></body></html>';
export const REAL_CATALOG = JSON.parse(
  readFileSync(fromRoot('assets/asset-catalog.json'), 'utf8'),
) as unknown;

export { createCapturingLogger, type CapturingLogger, type LogLine };

export interface TestServer {
  readonly baseUrl: string;
  readonly wsUrl: string;
  readonly db: TestDatabase;
  readonly clock: ManualClock;
  readonly logger: CapturingLogger;
  readonly composed: ComposedServer;
  close(): Promise<void>;
}

export interface StartOptions {
  readonly clockStart?: string;
  /**
   * A database prepared by the test (for example 360 flower rows written straight into
   * the store, unit-test-instructions "테스트 데이터"). The test closes it; close() does not.
   */
  readonly db?: TestDatabase;
}

export async function startTestServer(options: StartOptions = {}): Promise<TestServer> {
  const ownsDb = options.db === undefined;
  const db = options.db ?? (await createTestDatabase());
  const clock = new ManualClock(options.clockStart);
  const logger = createCapturingLogger();
  const app = Fastify({ logger: false });
  await app.register(websocket);
  const composed = await composeServer({
    db,
    catalogJson: REAL_CATALOG,
    env: {},
    allowedOrigins: [TEST_ORIGIN],
    clientIpHashSecret: TEST_IP_HASH_SECRET,
    recoveryHashSecret: TEST_RECOVERY_HASH_SECRET,
    guestPageTemplate: GUEST_PAGE_TEMPLATE,
    adminPageTemplate: TEST_ADMIN_PAGE,
    clock,
    logger,
    timers: false,
    passwordHashParams: TEST_HASH_PARAMS,
  });
  await composed.registerRoutes(app);
  await app.listen({ host: '127.0.0.1', port: 0 });
  const address = app.server.address();
  if (address === null || typeof address === 'string') throw new Error('no test server address');
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    wsUrl: `ws://127.0.0.1:${address.port}/ws/garden`,
    db,
    clock,
    logger,
    composed,
    close: async () => {
      composed.close();
      await app.close();
      if (ownsDb) await db.close();
    },
  };
}

export interface HttpResult {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  text: string;
  json: unknown;
}

/** Plain node:http request so tests control every header, including Origin and Cookie. */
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

export function firstSetCookie(result: HttpResult): string | null {
  const raw = result.headers['set-cookie'];
  return Array.isArray(raw) ? (raw[0] ?? null) : (raw ?? null);
}

/** Value of a successful Result body; throws with the body otherwise. */
export function valueOf<T>(result: HttpResult): T {
  const body = result.json as { ok?: boolean; value?: T } | null;
  if (!body || body.ok !== true)
    throw new Error(`expected ok, got ${result.status} ${result.text}`);
  return body.value as T;
}

export function errorCodeOf(result: HttpResult): string | undefined {
  return (result.json as { error?: { code?: string } } | null)?.error?.code;
}

export interface Call {
  readonly cookie?: string | null;
  /** null sends no Origin header. Defaults to TEST_ORIGIN. */
  readonly origin?: string | null;
  readonly body?: unknown;
  readonly rawBody?: string;
  readonly headers?: Record<string, string>;
}

/** Calls any path of the test server (guest or admin API) with JSON in and out. */
export function call(
  server: Pick<TestServer, 'baseUrl'>,
  method: 'GET' | 'POST',
  path: string,
  options: Call = {},
): Promise<HttpResult> {
  const headers: Record<string, string> = { ...options.headers };
  if (options.cookie) headers.cookie = options.cookie;
  if (options.origin !== null) headers.origin = options.origin ?? TEST_ORIGIN;
  let body: string | undefined;
  if (options.rawBody !== undefined) body = options.rawBody;
  else if (method === 'POST') body = JSON.stringify(options.body ?? {});
  if (body !== undefined && headers['content-type'] === undefined)
    headers['content-type'] = 'application/json';
  return sendHttp(`${server.baseUrl}${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body }),
  });
}

// ---------------------------------------------------------------------------
// Guests (through U1's real API, C1)
// ---------------------------------------------------------------------------

export interface TestGuest {
  readonly guestId: string;
  readonly nickname: string;
  /** `ourday_guest=<secret>` for a Cookie header. */
  readonly cookie: string;
}

let keyCounter = 0;

/** Registers a guest with the first approved preset the /garden page offers. */
export async function registerGuest(
  server: Pick<TestServer, 'baseUrl'>,
  nickname: string,
): Promise<TestGuest> {
  const page = await sendHttp(`${server.baseUrl}/garden`);
  const boot = page.text.match(
    /<script id="ourday-boot" type="application\/json">([\s\S]*?)<\/script>/,
  );
  if (!boot?.[1]) throw new Error('boot data not found on /garden');
  const avatars = (
    JSON.parse(boot[1]) as { avatars: { presets: Array<{ id: string; parts: object }> } }
  ).avatars;
  const preset = avatars.presets[0];
  if (!preset) throw new Error('no approved avatar preset in the catalog');
  keyCounter += 1;
  const result = await sendHttp(`${server.baseUrl}/api/guests`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: TEST_ORIGIN },
    body: JSON.stringify({
      nickname,
      avatar: { presetId: preset.id, parts: preset.parts },
      registrationKey: `u4-test-registration-key-${Date.now()}-${keyCounter}-abcdef`,
    }),
  });
  const cookie = firstSetCookie(result)?.match(/^(ourday_guest=[^;]+)/)?.[1];
  if (result.status !== 201 || !cookie)
    throw new Error(`guest registration failed: ${result.status} ${result.text}`);
  const guestId = (result.json as { guest: { guestId: string } }).guest.guestId;
  return { guestId, nickname, cookie };
}

// ---------------------------------------------------------------------------
// Flowers (U4 guest API)
// ---------------------------------------------------------------------------

export interface FlowerView {
  flowerId: string;
  spotId: string;
  tileX: number;
  tileY: number;
  nickname: string;
  plantedAt: string;
  message: { messageId: string; text: string } | null;
}

export interface GuestFlowers {
  flowers: FlowerView[];
  myFlowerId: string | null;
  writable: boolean;
}

export const readFlowers = (
  server: Pick<TestServer, 'baseUrl'>,
  guest: Pick<TestGuest, 'cookie'>,
) => call(server, 'GET', '/api/flowers', { cookie: guest.cookie });

export const plantFlower = (
  server: Pick<TestServer, 'baseUrl'>,
  guest: Pick<TestGuest, 'cookie'>,
  body: Record<string, unknown>,
) => call(server, 'POST', '/api/flowers', { cookie: guest.cookie, body });

export const writeMessage = (
  server: Pick<TestServer, 'baseUrl'>,
  guest: Pick<TestGuest, 'cookie'>,
  body: Record<string, unknown>,
) => call(server, 'POST', '/api/flowers/mine/message', { cookie: guest.cookie, body });

// ---------------------------------------------------------------------------
// Admins (U3 account command and login, C6)
// ---------------------------------------------------------------------------

export interface TestAdmin {
  readonly adminId: string;
  readonly loginId: string;
  /** Throwaway, made in the test and gone with the database. */
  readonly password: string;
}

let adminCounter = 0;

export async function createAdmin(server: Pick<TestServer, 'db' | 'clock'>): Promise<TestAdmin> {
  adminCounter += 1;
  const loginId = `admin${adminCounter}`;
  const password = `pw-${randomUUID()}`;
  const created = await createAdminAccount(
    { db: server.db, clock: server.clock, hashParams: TEST_HASH_PARAMS },
    { loginId, displayName: `관리자${adminCounter}`, password },
  );
  if (!created.ok) throw new Error(`createAdmin failed: ${created.error.code}`);
  return { adminId: created.value.adminId, loginId, password };
}

/** Logs in through the real API and returns `ourday_admin=<secret>` for a Cookie header. */
export async function loginAdmin(
  server: Pick<TestServer, 'baseUrl'>,
  admin: Pick<TestAdmin, 'loginId' | 'password'>,
): Promise<string> {
  const result = await call(server, 'POST', '/admin/api/login', {
    body: { loginId: admin.loginId, password: admin.password },
  });
  const match = firstSetCookie(result)?.match(/^(ourday_admin=[^;]+)/);
  if (result.status !== 200 || !match?.[1])
    throw new Error(`login failed: ${result.status} ${result.text}`);
  return match[1];
}

/** A logged-in admin's cookie, in one step. */
export async function adminCookie(
  server: TestServer,
): Promise<{ admin: TestAdmin; cookie: string }> {
  const admin = await createAdmin(server);
  return { admin, cookie: await loginAdmin(server, admin) };
}

/** Changes the garden mode through U3's admin API (C2 owner). */
export async function setMode(
  server: TestServer,
  cookie: string,
  to: 'normal' | 'festival' | 'memory',
): Promise<void> {
  const result = await call(server, 'POST', '/admin/api/garden/mode', { cookie, body: { to } });
  if (result.status !== 200) throw new Error(`mode change failed: ${result.status} ${result.text}`);
}

/** Deletes one guest through U3's admin API (C7 run with every registered step). */
export async function deleteGuest(server: TestServer, cookie: string, guestId: string) {
  return call(server, 'POST', '/admin/api/deletions', {
    cookie,
    body: { guestId, requestedOn: null },
  });
}
