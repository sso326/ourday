/**
 * U1+U3+U2 test server built with the real apps/web composition (compose.ts).
 * Listens on 127.0.0.1, port 0 (NFR6). Each test file starts and closes its own.
 */
import { readFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { fileURLToPath } from 'node:url';
import websocket from '@fastify/websocket';
import Fastify from 'fastify';
// eslint-disable-next-line no-restricted-imports -- test-only: run the real apps/web composition (plan Step 2)
import { composeServer, type ComposedServer } from '../../../../apps/web/server/compose';
import {
  TEST_CATALOG,
  TEST_IP_HASH_SECRET,
  TEST_ORIGIN,
  TEST_RECOVERY_HASH_SECRET,
  TEST_WEDDING_ENV,
} from './fixtures';
import { ManualClock } from './manual-clock';
import { createTestDatabase, type TestDatabase } from './test-db';

const GUEST_PAGE_TEMPLATE = readFileSync(
  fileURLToPath(new URL('../../../../apps/web/index.html', import.meta.url)),
  'utf8',
);
const TEST_ADMIN_PAGE =
  '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>OUR DAY 관리</title></head>' +
  '<body><div id="admin-root"></div></body></html>';

export interface LogLine {
  readonly level: 'info' | 'warn' | 'error';
  readonly obj: Record<string, unknown>;
  readonly msg: string | undefined;
}

export interface CapturingLogger {
  readonly lines: LogLine[];
  info(obj: object, msg?: string): void;
  warn(obj: object, msg?: string): void;
  error(obj: object, msg?: string): void;
  events(): string[];
  /** Every logged line as one JSON text, to check nothing secret was written. */
  text(): string;
}

export function createCapturingLogger(): CapturingLogger {
  const lines: LogLine[] = [];
  const push = (level: LogLine['level']) => (obj: object, msg?: string) => {
    lines.push({ level, obj: { ...(obj as Record<string, unknown>) }, msg });
  };
  return {
    lines,
    info: push('info'),
    warn: push('warn'),
    error: push('error'),
    events: () => lines.map((l) => String(l.obj.event ?? '')),
    text: () => JSON.stringify(lines),
  };
}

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
  readonly maxGuests?: number;
  readonly env?: Readonly<Record<string, string | undefined>>;
}

export async function startTestServer(options: StartOptions = {}): Promise<TestServer> {
  const db = await createTestDatabase();
  const clock = new ManualClock();
  const logger = createCapturingLogger();
  const app = Fastify({ logger: false });
  await app.register(websocket);
  const composed = await composeServer({
    db,
    catalogJson: TEST_CATALOG,
    env: options.env ?? TEST_WEDDING_ENV,
    allowedOrigins: [TEST_ORIGIN],
    clientIpHashSecret: TEST_IP_HASH_SECRET,
    recoveryHashSecret: TEST_RECOVERY_HASH_SECRET,
    guestPageTemplate: GUEST_PAGE_TEMPLATE,
    adminPageTemplate: TEST_ADMIN_PAGE,
    clock,
    logger,
    timers: false,
    passwordHashParams: { N: 1024, r: 8, p: 1, keyLength: 32 },
    ...(options.maxGuests === undefined ? {} : { maxGuests: options.maxGuests }),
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

/** Every Set-Cookie line of a response. */
export function setCookies(result: HttpResult): string[] {
  const raw = result.headers['set-cookie'];
  return Array.isArray(raw) ? raw : raw === undefined ? [] : [raw];
}

/** `name=value` of the named Set-Cookie, ready for a Cookie header, or null. */
export function cookieFrom(result: HttpResult, name: string): string | null {
  for (const line of setCookies(result)) {
    const match = new RegExp(`^(${name}=[^;]*)`).exec(line);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function errorCodeOf(result: HttpResult): string | undefined {
  return (result.json as { error?: { code?: string } } | null)?.error?.code;
}

/** Reads the JSON boot data the server embeds in the /garden page. */
export function readBoot(html: string): {
  guest: { guestId: string; nickname: string } | null;
  gardenState: { weddingInfo: Record<string, string> } | null;
  avatars: { presets: Array<{ id: string; parts: object }> };
} {
  const match = html.match(
    /<script id="ourday-boot" type="application\/json">([\s\S]*?)<\/script>/,
  );
  if (!match?.[1]) throw new Error('boot data not found in page');
  return JSON.parse(match[1]) as ReturnType<typeof readBoot>;
}

export interface TestGuest {
  readonly guestId: string;
  readonly nickname: string;
  /** `ourday_guest=<secret>` for a Cookie header. */
  readonly cookie: string;
}

let keyCounter = 0;

/** Registers a guest through U1's real API with the first approved preset. */
export async function registerGuest(
  server: Pick<TestServer, 'baseUrl'>,
  nickname: string,
): Promise<TestGuest> {
  const page = await sendHttp(`${server.baseUrl}/garden`);
  const preset = readBoot(page.text).avatars.presets[0];
  if (!preset) throw new Error('no approved avatar preset in the test catalog');
  keyCounter += 1;
  const result = await sendHttp(`${server.baseUrl}/api/guests`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: TEST_ORIGIN },
    body: JSON.stringify({
      nickname,
      avatar: { presetId: preset.id, parts: preset.parts },
      registrationKey: `u2-test-registration-key-${Date.now()}-${keyCounter}-abcdef`,
    }),
  });
  const cookie = cookieFrom(result, 'ourday_guest');
  if (result.status !== 201 || !cookie)
    throw new Error(`guest registration failed: ${result.status} ${result.text}`);
  const guestId = (result.json as { guest: { guestId: string } }).guest.guestId;
  return { guestId, nickname, cookie };
}

export interface RecoveryCall {
  readonly cookie?: string | null;
  /** null sends no Origin header. Defaults to TEST_ORIGIN. */
  readonly origin?: string | null;
  readonly body?: unknown;
}

function headersFor(call: RecoveryCall, json: boolean): Record<string, string> {
  const headers: Record<string, string> = {};
  if (json) headers['content-type'] = 'application/json';
  if (call.cookie) headers.cookie = call.cookie;
  if (call.origin !== null) headers.origin = call.origin ?? TEST_ORIGIN;
  return headers;
}

/** POST /api/recovery-code (get a new recovery code). */
export function issueRecoveryCode(
  server: Pick<TestServer, 'baseUrl'>,
  call: RecoveryCall = {},
): Promise<HttpResult> {
  return sendHttp(`${server.baseUrl}/api/recovery-code`, {
    method: 'POST',
    headers: headersFor(call, true),
    body: JSON.stringify(call.body ?? {}),
  });
}

/** GET /api/recovery-code (the current code number). */
export function currentRecoveryCode(
  server: Pick<TestServer, 'baseUrl'>,
  call: RecoveryCall = {},
): Promise<HttpResult> {
  return sendHttp(`${server.baseUrl}/api/recovery-code`, {
    method: 'GET',
    headers: headersFor(call, false),
  });
}

/** POST /api/recovery (resume with a code). */
export function resumeWithCode(
  server: Pick<TestServer, 'baseUrl'>,
  code: unknown,
  call: RecoveryCall = {},
): Promise<HttpResult> {
  return sendHttp(`${server.baseUrl}/api/recovery`, {
    method: 'POST',
    headers: headersFor(call, true),
    body: JSON.stringify(call.body ?? { code }),
  });
}
