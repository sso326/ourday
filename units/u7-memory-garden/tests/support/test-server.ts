/**
 * U1+U3+U2+U4+U5+U6+U7 test server built with the real apps/web composition (compose.ts).
 * Listens on 127.0.0.1, port 0 (NFR6). Each test file starts and closes its own.
 * The photo store is U5's memory store (no Tigris, no secrets), the asset catalog is the
 * real assets/asset-catalog.json, and time is a manual clock the test moves.
 *
 * Like main.ts, the server also answers GET /healthz and GET /assets/* (registered before the
 * Units' routes), so the tests can check that the retention guard lets them through.
 * A "restart" is a second server on the same database (unit-test-instructions).
 */
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { fileURLToPath } from 'node:url';
import websocket from '@fastify/websocket';
import Fastify from 'fastify';
import sharp from 'sharp';
import { composeServer, type ComposedServer } from './app-composition';
import { createCapturingLogger, type CapturingLogger } from './capturing-logger';
import { AFTER_WEDDING, ManualClock, recordingWait } from './manual-clock';
import {
  computeFlowerSpots,
  createAdminAccount,
  createMemoryPhotoStorage,
  type MemoryPhotoStorage,
} from './other-units';
import { createTestDatabase, type TestDatabase } from './test-db';

/** The only origin the test server accepts. */
export const TEST_ORIGIN = 'https://garden.test';
/** An origin that is not allowed. */
export const OTHER_ORIGIN = 'https://elsewhere.test';
/** Test-only HMAC key for client address hashing. Not a real secret. */
export const TEST_IP_HASH_SECRET = 'test-only-client-ip-hash-secret';
/** Test-only HMAC key for recovery codes (U2, 32+ bytes). Not a real secret. */
export const TEST_RECOVERY_HASH_SECRET = 'test-only-recovery-hash-secret-u7-0123456789';
/** Low scrypt cost so admin logins in tests are fast. */
export const TEST_HASH_PARAMS = { N: 1024, r: 8, p: 1, keyLength: 32 } as const;

const fromRoot = (path: string) => fileURLToPath(new URL(`../../../../${path}`, import.meta.url));

const GUEST_PAGE_TEMPLATE = readFileSync(fromRoot('apps/web/index.html'), 'utf8');
/** Stand-in for the built admin.html (the real one is built by Vite). */
const TEST_ADMIN_PAGE =
  '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>OUR DAY 관리</title></head>' +
  '<body><div id="admin-root"></div></body></html>';
/** Wedding info for the farewell page (U3 checks it, BR3.3); test values, not secrets. */
export const WEDDING_ENV = {
  WEDDING_VENUE_NAME: '매화홀',
  INVITATION_URL: 'https://invitation.test/ourday',
  DELETION_CONTACT: '신랑 신부에게 연락해 주세요',
};
const REAL_CATALOG: unknown = JSON.parse(
  readFileSync(fromRoot('assets/asset-catalog.json'), 'utf8'),
);

export interface TestServer {
  readonly baseUrl: string;
  readonly wsUrl: string;
  readonly db: TestDatabase;
  readonly clock: ManualClock;
  readonly logger: CapturingLogger;
  /** null when the server was started with photos 'off' or 'none'. */
  readonly storage: MemoryPhotoStorage | null;
  readonly composed: ComposedServer;
  /** The start-up waits of the retention window loader (recorded, not slept). */
  readonly retentionWaits: number[];
  close(): Promise<void>;
}

export interface StartOptions {
  readonly clockStart?: string;
  /** Re-use a database (a "restart" of the server). Not closed by close() then. */
  readonly db?: TestDatabase;
  /** 'memory' (default) U5 on the memory store; 'off' U5 without a store; 'none' U5 left out. */
  readonly photos?: 'memory' | 'off' | 'none';
  /** Re-use a memory store (with photos 'memory'). */
  readonly storage?: MemoryPhotoStorage;
  /** false leaves U7 out (the U1 to U6 composition). */
  readonly retention?: boolean;
  /** Share the clock of another server (restart). */
  readonly clock?: ManualClock;
  /** Open photo uploads with a first admin account. Default: only with a fresh database. */
  readonly openPhotoUploads?: boolean;
}

export async function startTestServer(options: StartOptions = {}): Promise<TestServer> {
  const ownDb = options.db === undefined;
  const db = options.db ?? (await createTestDatabase());
  const clock = options.clock ?? new ManualClock(options.clockStart ?? AFTER_WEDDING);
  const logger = createCapturingLogger();
  const photos = options.photos ?? 'memory';
  const storage = photos === 'memory' ? (options.storage ?? createMemoryPhotoStorage()) : null;
  const waits = recordingWait();
  const app = Fastify({ logger: false });
  await app.register(websocket);
  // What main.ts registers before the Units: process health and the built files.
  app.get('/healthz', async (_request, reply) =>
    reply.header('cache-control', 'no-store').send({ status: 'ok' }),
  );
  app.get('/assets/*', async (_request, reply) => reply.type('text/plain').send('asset'));
  const composed = await composeServer({
    db,
    catalogJson: REAL_CATALOG,
    env: WEDDING_ENV,
    allowedOrigins: [TEST_ORIGIN],
    clientIpHashSecret: TEST_IP_HASH_SECRET,
    recoveryHashSecret: TEST_RECOVERY_HASH_SECRET,
    guestPageTemplate: GUEST_PAGE_TEMPLATE,
    adminPageTemplate: TEST_ADMIN_PAGE,
    clock,
    logger,
    timers: false,
    passwordHashParams: TEST_HASH_PARAMS,
    ...(photos === 'none' ? {} : { photoStorage: storage }),
    // U6 too, as in main.ts (its readiness reads the real catalog, so it never waits).
    festival: { wait: async () => undefined },
    ...(options.retention === false ? {} : { retention: { wait: waits.wait } }),
  });
  await composed.registerRoutes(app);
  // U3 starts with photo uploads closed; the tests upload photos, so open them (before
  // the retention end; the switch is the garden setting, not a guest record).
  // A restart on the same database keeps the switch (and U3 allows only two accounts).
  if (options.openPhotoUploads ?? ownDb) {
    const opener = await createAdmin({ db, clock });
    await composed.u3.gardenState.setPhotoUploadsOpen(opener.adminId, true);
  }
  await app.listen({ host: '127.0.0.1', port: 0 });
  const address = app.server.address();
  if (address === null || typeof address === 'string') throw new Error('no test server address');
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    wsUrl: `ws://127.0.0.1:${address.port}/ws/garden`,
    db,
    clock,
    logger,
    storage,
    composed,
    retentionWaits: waits.waits,
    close: async () => {
      composed.close();
      await app.close();
      if (ownDb) await db.close();
    },
  };
}

/** The composed U7 module (always there when the test server started it). */
export function u7Of(server: Pick<TestServer, 'composed'>) {
  const module = server.composed.u7;
  if (module === null) throw new Error('U7 was not composed');
  return module;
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
  options: { method?: string; headers?: Record<string, string>; body?: string | Buffer } = {},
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
}

/** Calls any path of the test server (guest or admin API) with JSON in and out. */
export function call(
  server: Pick<TestServer, 'baseUrl'>,
  method: 'GET' | 'POST',
  path: string,
  options: Call = {},
): Promise<HttpResult> {
  const headers: Record<string, string> = {};
  if (options.cookie) headers.cookie = options.cookie;
  if (options.origin !== null) headers.origin = options.origin ?? TEST_ORIGIN;
  const body = method === 'POST' ? JSON.stringify(options.body ?? {}) : undefined;
  if (body !== undefined) headers['content-type'] = 'application/json';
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

/** The boot data of the /garden page (U1). */
export function bootOf(page: HttpResult): {
  gardenState: { mode: string; weddingInfo: Record<string, string> } | null;
  avatars: { presets: Array<{ id: string; parts: object }> };
} {
  const boot = page.text.match(
    /<script id="ourday-boot" type="application\/json">([\s\S]*?)<\/script>/,
  );
  if (!boot?.[1]) throw new Error('boot data not found on /garden');
  return JSON.parse(boot[1]) as ReturnType<typeof bootOf>;
}

/** Registers a guest with the first approved preset the /garden page offers. */
export async function registerGuest(
  server: Pick<TestServer, 'baseUrl'>,
  nickname: string,
): Promise<TestGuest> {
  const preset = bootOf(await sendHttp(`${server.baseUrl}/garden`)).avatars.presets[0];
  if (!preset) throw new Error('no approved avatar preset in the catalog');
  keyCounter += 1;
  const result = await sendHttp(`${server.baseUrl}/api/guests`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: TEST_ORIGIN },
    body: JSON.stringify({
      nickname,
      avatar: { presetId: preset.id, parts: preset.parts },
      registrationKey: `u7-test-registration-key-${Date.now()}-${keyCounter}-abcdef`,
    }),
  });
  const cookie = firstSetCookie(result)?.match(/^(ourday_guest=[^;]+)/)?.[1];
  if (result.status !== 201 || !cookie)
    throw new Error(`guest registration failed: ${result.status} ${result.text}`);
  const guestId = (result.json as { guest: { guestId: string } }).guest.guestId;
  return { guestId, nickname, cookie };
}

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
  const loginId = `admin${adminCounter}-${randomUUID().slice(0, 8)}`;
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

// ---------------------------------------------------------------------------
// Mode (U3 mode API)
// ---------------------------------------------------------------------------

export const changeMode = (
  server: TestServer,
  cookie: string,
  to: 'normal' | 'festival' | 'memory',
) => call(server, 'POST', '/admin/api/garden/mode', { cookie, body: { to } });

/** Switches to Memory Garden through U3's API; throws when it is refused. */
export async function memoryOn(server: TestServer, cookie: string): Promise<void> {
  const result = await changeMode(server, cookie, 'memory');
  if (result.status !== 200) throw new Error(`memory refused: ${result.status} ${result.text}`);
}

// ---------------------------------------------------------------------------
// Flowers and messages (U4's real API)
// ---------------------------------------------------------------------------

let spotIndex = 0;
const spots = (() => {
  const result = computeFlowerSpots();
  if (!result.ok) throw new Error('no flower spots');
  return result.value;
})();

export const nextSpotId = (): string => {
  const spot = spots[spotIndex % spots.length];
  spotIndex += 1;
  if (!spot) throw new Error('no spot');
  return spot.spotId;
};

export interface PlantedFlower {
  readonly flowerId: string;
  readonly messageId: string | null;
}

/** Plants the guest's flower with an optional message through U4's guest API. */
export async function plantFlower(
  server: TestServer,
  guest: TestGuest,
  message?: string,
): Promise<PlantedFlower> {
  const spotId = nextSpotId();
  const result = await call(server, 'POST', '/api/flowers', {
    cookie: guest.cookie,
    body: message === undefined ? { spotId } : { spotId, message },
  });
  const value = valueOf<{
    flower: { flowerId: string; message: { messageId: string } | null };
  }>(result);
  return { flowerId: value.flower.flowerId, messageId: value.flower.message?.messageId ?? null };
}

/** Hides a message through U4's admin API. */
export async function hideMessage(server: TestServer, cookie: string, messageId: string) {
  const result = await call(
    server,
    'POST',
    `/admin/api/messages/${encodeURIComponent(messageId)}/hide`,
    { cookie },
  );
  if (result.status !== 200) throw new Error(`hide failed: ${result.status} ${result.text}`);
}

// ---------------------------------------------------------------------------
// Photos (U5's real API on the memory store)
// ---------------------------------------------------------------------------

const jpeg = () =>
  sharp({ create: { width: 120, height: 80, channels: 3, background: { r: 120, g: 170, b: 110 } } })
    .jpeg()
    .toBuffer();

function multipart(fields: Record<string, string>, file: Buffer) {
  const boundary = `----u7test${randomUUID().replace(/-/g, '')}`;
  const chunks: Buffer[] = [];
  for (const [name, value] of Object.entries(fields)) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`,
      ),
    );
  }
  chunks.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="photo.jpg"\r\n` +
        'Content-Type: image/jpeg\r\n\r\n',
    ),
    file,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  );
  return { body: Buffer.concat(chunks), contentType: `multipart/form-data; boundary=${boundary}` };
}

/** Sends one photo as the guest (U5 POST /api/photos) and returns the raw answer. */
export async function sendPhoto(server: TestServer, guest: TestGuest): Promise<HttpResult> {
  const { body, contentType } = multipart(
    { uploadKey: `u7-key-${randomUUID().replace(/-/g, '')}`.slice(0, 40), consent: 'true' },
    await jpeg(),
  );
  return sendHttp(`${server.baseUrl}/api/photos`, {
    method: 'POST',
    headers: { 'content-type': contentType, cookie: guest.cookie, origin: TEST_ORIGIN },
    body,
  });
}

interface AdminPhotoList {
  photos: Array<{ photoId: string }>;
}

/** Uploads one photo as the guest and returns its id from the admin pending list. */
export async function uploadPhoto(
  server: TestServer,
  guest: TestGuest,
  cookie: string,
): Promise<string> {
  const pending = () => call(server, 'GET', '/admin/api/photos?status=pending', { cookie });
  const before = new Set(valueOf<AdminPhotoList>(await pending()).photos.map((p) => p.photoId));
  const uploaded = await sendPhoto(server, guest);
  if (uploaded.status !== 200)
    throw new Error(`upload failed: ${uploaded.status} ${uploaded.text}`);
  const fresh = valueOf<AdminPhotoList>(await pending()).photos.find((p) => !before.has(p.photoId));
  if (!fresh) throw new Error('uploaded photo not in the pending list');
  return fresh.photoId;
}

export async function reviewPhoto(
  server: TestServer,
  cookie: string,
  photoId: string,
  to: 'approved' | 'rejected',
): Promise<void> {
  const result = await call(
    server,
    'POST',
    `/admin/api/photos/${encodeURIComponent(photoId)}/review`,
    { cookie, body: { to } },
  );
  if (result.status !== 200) throw new Error(`review failed: ${result.status} ${result.text}`);
}

// ---------------------------------------------------------------------------
// A garden with something in it: guests, flowers, messages (one hidden), photos
// ---------------------------------------------------------------------------

export interface FilledGarden {
  readonly guests: TestGuest[];
  readonly hiddenText: string;
  readonly shownText: string;
  readonly photos: { approved: string; pending: string; rejected: string } | null;
}

/** Three guests, two flowers with messages (one hidden), and with photos on: three photos. */
export async function fillGarden(
  server: TestServer,
  adminCookieValue: string,
): Promise<FilledGarden> {
  const guests = [
    await registerGuest(server, '수아'),
    await registerGuest(server, '민준'),
    await registerGuest(server, '하린'),
  ];
  const [a, b, c] = guests as [TestGuest, TestGuest, TestGuest];
  const shownText = '두 사람 오래오래 행복하세요';
  const hiddenText = '숨겨야 하는 메시지';
  await plantFlower(server, a, shownText);
  const hidden = await plantFlower(server, b, hiddenText);
  if (hidden.messageId) await hideMessage(server, adminCookieValue, hidden.messageId);
  let photos: FilledGarden['photos'] = null;
  if (server.storage !== null) {
    const approved = await uploadPhoto(server, a, adminCookieValue);
    const rejected = await uploadPhoto(server, b, adminCookieValue);
    const pending = await uploadPhoto(server, c, adminCookieValue);
    await reviewPhoto(server, adminCookieValue, approved, 'approved');
    await reviewPhoto(server, adminCookieValue, rejected, 'rejected');
    photos = { approved, pending, rejected };
  }
  return { guests, hiddenText, shownText, photos };
}

// ---------------------------------------------------------------------------
// The U7 admin API
// ---------------------------------------------------------------------------

export interface RetentionStatusBody {
  phase: 'before' | 'open' | 'running' | 'failed' | 'done';
  overdue: boolean;
  warning: boolean;
  closesAt: string;
  requestedOn: string;
  dueOn: string;
  today: string;
  daysLeft: number;
  deletionId: string | null;
  stepsDone: string[];
  stepsSkipped: string[];
  failedStep: string | null;
  completedAt: string | null;
  counts: { guests: number; flowers: number; photos: number } | null;
}

export const retentionStatus = (server: TestServer, cookie: string | null) =>
  call(server, 'GET', '/admin/api/retention', { cookie });

export const deleteAll = (server: TestServer, cookie: string | null, origin?: string | null) =>
  call(server, 'POST', '/admin/api/retention/delete-all', {
    cookie,
    ...(origin === undefined ? {} : { origin }),
  });

/** Waits until the in-server deletion job is idle, then reads the status. */
export async function settledStatus(
  server: TestServer,
  cookie: string,
): Promise<RetentionStatusBody> {
  await u7Of(server).deleteAll.settled();
  return valueOf<RetentionStatusBody>(await retentionStatus(server, cookie));
}
