/**
 * U1+U3 test server built with the real apps/web composition (compose.ts).
 * Listens on 127.0.0.1, port 0 (NFR6). Each test file starts and closes its own.
 */
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { fileURLToPath } from 'node:url';
import websocket from '@fastify/websocket';
import Fastify from 'fastify';
import { createAdminAccount } from '../../server/access/account-commands';
import type { ScryptParams } from '../../server/access/password';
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
export const TEST_RECOVERY_HASH_SECRET = 'test-only-recovery-hash-secret-u3-0123456789';
/** Low scrypt cost so tests run fast; production cost is checked in password tests. */
export const TEST_HASH_PARAMS: ScryptParams = { N: 1024, r: 8, p: 1, keyLength: 32 };

const GUEST_PAGE_TEMPLATE = readFileSync(
  fileURLToPath(new URL('../../../../apps/web/index.html', import.meta.url)),
  'utf8',
);
/** Stand-in for the built admin.html (the real one is built by Vite). */
export const TEST_ADMIN_PAGE =
  '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>OUR DAY 관리</title></head>' +
  '<body><div id="admin-root"></div></body></html>';
const TEST_CATALOG = JSON.parse(
  readFileSync(fileURLToPath(new URL('./test-catalog.json', import.meta.url)), 'utf8'),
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
  /** Wedding info variables (BR3.3). Defaults to empty values. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly recordCountTimeoutMs?: number;
}

export async function startTestServer(options: StartOptions = {}): Promise<TestServer> {
  const db = await createTestDatabase();
  const clock = new ManualClock(options.clockStart);
  const logger = createCapturingLogger();
  const app = Fastify({ logger: false });
  await app.register(websocket);
  const composed = await composeServer({
    db,
    catalogJson: TEST_CATALOG,
    env: options.env ?? {},
    allowedOrigins: [TEST_ORIGIN],
    clientIpHashSecret: TEST_IP_HASH_SECRET,
    recoveryHashSecret: TEST_RECOVERY_HASH_SECRET,
    guestPageTemplate: GUEST_PAGE_TEMPLATE,
    adminPageTemplate: TEST_ADMIN_PAGE,
    clock,
    logger,
    timers: false,
    passwordHashParams: TEST_HASH_PARAMS,
    ...(options.recordCountTimeoutMs === undefined
      ? {}
      : { recordCountTimeoutMs: options.recordCountTimeoutMs }),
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

// ---------------------------------------------------------------------------
// Admin helpers
// ---------------------------------------------------------------------------

export interface TestAdmin {
  readonly adminId: string;
  readonly loginId: string;
  readonly displayName: string;
  /** Throwaway, made in the test and gone with the database. */
  readonly password: string;
}

let adminCounter = 0;

/** Creates an admin account with the real account command (BR1.7). */
export async function createAdmin(
  server: Pick<TestServer, 'db' | 'clock'>,
  input: { loginId?: string; displayName?: string; password?: string } = {},
): Promise<TestAdmin> {
  adminCounter += 1;
  const loginId = input.loginId ?? `admin${adminCounter}`;
  const displayName = input.displayName ?? `관리자${adminCounter}`;
  const password = input.password ?? `pw-${randomUUID()}`;
  const created = await createAdminAccount(
    { db: server.db, clock: server.clock, hashParams: TEST_HASH_PARAMS },
    { loginId, displayName, password },
  );
  if (!created.ok) throw new Error(`createAdmin failed: ${created.error.code}`);
  return { adminId: created.value.adminId, loginId, displayName, password };
}

export interface AdminCall {
  readonly cookie?: string | null;
  /** null sends no Origin header. Defaults to TEST_ORIGIN. */
  readonly origin?: string | null;
  readonly body?: unknown;
  readonly rawBody?: string;
  readonly headers?: Record<string, string>;
}

/** Calls an admin API path (absolute, e.g. /admin/api/me). */
export function adminCall(
  server: Pick<TestServer, 'baseUrl'>,
  method: 'GET' | 'POST',
  path: string,
  call: AdminCall = {},
): Promise<HttpResult> {
  const headers: Record<string, string> = { ...call.headers };
  if (call.cookie) headers.cookie = call.cookie;
  if (call.origin !== null) headers.origin = call.origin ?? TEST_ORIGIN;
  let body: string | undefined;
  if (call.rawBody !== undefined) body = call.rawBody;
  else if (method === 'POST') body = JSON.stringify(call.body ?? {});
  if (body !== undefined && headers['content-type'] === undefined)
    headers['content-type'] = 'application/json';
  return sendHttp(`${server.baseUrl}${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body }),
  });
}

/** Logs in through the real API and returns `ourday_admin=<secret>` for a Cookie header. */
export async function loginAdmin(
  server: Pick<TestServer, 'baseUrl'>,
  admin: Pick<TestAdmin, 'loginId' | 'password'>,
): Promise<string> {
  const result = await adminCall(server, 'POST', '/admin/api/login', {
    body: { loginId: admin.loginId, password: admin.password },
  });
  const match = firstSetCookie(result)?.match(/^(ourday_admin=[^;]+)/);
  if (result.status !== 200 || !match?.[1])
    throw new Error(`login failed: ${result.status} ${result.text}`);
  return match[1];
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

// ---------------------------------------------------------------------------
// Guest helpers (through U1's real API)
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
  if (!preset) throw new Error('no approved avatar preset in the test catalog');
  keyCounter += 1;
  const result = await sendHttp(`${server.baseUrl}/api/guests`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: TEST_ORIGIN },
    body: JSON.stringify({
      nickname,
      avatar: { presetId: preset.id, parts: preset.parts },
      registrationKey: `u3-test-registration-key-${Date.now()}-${keyCounter}-abcdef`,
    }),
  });
  const cookie = firstSetCookie(result)?.match(/^(ourday_guest=[^;]+)/)?.[1];
  if (result.status !== 201 || !cookie)
    throw new Error(`guest registration failed: ${result.status} ${result.text}`);
  const guestId = (result.json as { guest: { guestId: string } }).guest.guestId;
  return { guestId, nickname, cookie };
}
