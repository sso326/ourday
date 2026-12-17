/**
 * U1+U3+U2+U4+U5+U6 test server built with the real apps/web composition (compose.ts).
 * Listens on 127.0.0.1, port 0 (NFR6). Each test file starts and closes its own.
 * The photo store is U5's memory store (no Tigris, no secrets), the asset catalog is the
 * real assets/asset-catalog.json, and the Festival environment and approved asset list
 * come from the test (development by default).
 */
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { fileURLToPath } from 'node:url';
import websocket from '@fastify/websocket';
import Fastify from 'fastify';
import sharp from 'sharp';
import type { FestivalEnv } from '../../domain/readiness';
import { composeServer, type ComposedServer } from './app-composition';
import { readsCatalog, REAL_CATALOG, type CatalogReader } from './asset-list';
import { createCapturingLogger, type CapturingLogger } from './capturing-logger';
import { DEVELOPMENT_ENV } from './env';
import { ManualClock, recordingWait } from './manual-clock';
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
export const TEST_RECOVERY_HASH_SECRET = 'test-only-recovery-hash-secret-u6-0123456789';
/** Low scrypt cost so admin logins in tests are fast. */
export const TEST_HASH_PARAMS = { N: 1024, r: 8, p: 1, keyLength: 32 } as const;

const fromRoot = (path: string) => fileURLToPath(new URL(`../../../../${path}`, import.meta.url));

const GUEST_PAGE_TEMPLATE = readFileSync(fromRoot('apps/web/index.html'), 'utf8');
/** Stand-in for the built admin.html (the real one is built by Vite). */
const TEST_ADMIN_PAGE =
  '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>OUR DAY 관리</title></head>' +
  '<body><div id="admin-root"></div></body></html>';
/** Stand-in for the built venue.html, with the same boot placeholder. */
export const TEST_VENUE_PAGE =
  '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>OUR DAY 큰 화면</title></head>' +
  '<body><div id="venue-root"></div><!--ourday-venue--></body></html>';

export interface TestServer {
  readonly baseUrl: string;
  readonly wsUrl: string;
  readonly venueWsUrl: string;
  readonly db: TestDatabase;
  readonly clock: ManualClock;
  readonly logger: CapturingLogger;
  readonly storage: MemoryPhotoStorage;
  readonly composed: ComposedServer;
  /** The start-up waits of the readiness loader (1 s each, recorded, not slept). */
  readonly readinessWaits: number[];
  close(): Promise<void>;
}

export interface StartOptions {
  readonly clockStart?: string;
  readonly env?: FestivalEnv;
  readonly readCatalog?: CatalogReader;
  /** null leaves the venue page template out (the page then answers 503 after the admin check). */
  readonly venuePageTemplate?: string | null;
}

export async function startTestServer(options: StartOptions = {}): Promise<TestServer> {
  const db = await createTestDatabase();
  const clock = new ManualClock(options.clockStart);
  const logger = createCapturingLogger();
  const storage = createMemoryPhotoStorage();
  const waits = recordingWait();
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
    photoStorage: storage,
    festival: {
      env: options.env ?? DEVELOPMENT_ENV,
      readCatalog: options.readCatalog ?? readsCatalog(),
      venuePageTemplate:
        options.venuePageTemplate === undefined ? TEST_VENUE_PAGE : options.venuePageTemplate,
      wait: waits.wait,
    },
  });
  await composed.registerRoutes(app);
  // U3 starts with photo uploads closed; the frame tests upload photos, so open them.
  const opener = await createAdmin({ db, clock });
  const opened = await composed.u3.gardenState.setPhotoUploadsOpen(opener.adminId, true);
  if (!opened.ok) throw new Error(`could not open photo uploads: ${opened.error.code}`);
  await app.listen({ host: '127.0.0.1', port: 0 });
  const address = app.server.address();
  if (address === null || typeof address === 'string') throw new Error('no test server address');
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    wsUrl: `ws://127.0.0.1:${address.port}/ws/garden`,
    venueWsUrl: `ws://127.0.0.1:${address.port}/admin/ws/garden`,
    db,
    clock,
    logger,
    storage,
    composed,
    readinessWaits: waits.waits,
    close: async () => {
      composed.close();
      await app.close();
      await db.close();
    },
  };
}

/** The composed U6 module (always there when the test server started it). */
export function u6Of(server: Pick<TestServer, 'composed'>) {
  const module = server.composed.u6;
  if (module === null) throw new Error('U6 was not composed');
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
  /** A raw body sent as is (with content-type application/json). */
  readonly rawBody?: string;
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
  const body =
    method === 'POST' ? (options.rawBody ?? JSON.stringify(options.body ?? {})) : undefined;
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
      registrationKey: `u6-test-registration-key-${Date.now()}-${keyCounter}-abcdef`,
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

// ---------------------------------------------------------------------------
// Mode (U6 start API, U3 mode API)
// ---------------------------------------------------------------------------

export const startFestival = (server: TestServer, cookie: string) =>
  call(server, 'POST', '/admin/api/festival/start', { cookie });

export const changeMode = (
  server: TestServer,
  cookie: string,
  to: 'normal' | 'festival' | 'memory',
) => call(server, 'POST', '/admin/api/garden/mode', { cookie, body: { to } });

export const undoMode = (server: TestServer, cookie: string) =>
  call(server, 'POST', '/admin/api/garden/mode/undo', { cookie });

/** Starts the Festival through the U6 API; throws when it does not start. */
export async function festivalOn(server: TestServer, cookie: string): Promise<void> {
  const result = await startFestival(server, cookie);
  if (result.status !== 200) throw new Error(`start failed: ${result.status} ${result.text}`);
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

export interface PlantedMessage {
  readonly flowerId: string;
  readonly messageId: string | null;
}

/** Plants the guest's flower with an optional message through U4's guest API. */
export async function plantFlower(
  server: TestServer,
  guest: TestGuest,
  message?: string,
): Promise<PlantedMessage> {
  const spot = spots[spotIndex % spots.length];
  spotIndex += 1;
  if (!spot) throw new Error('no spot');
  const result = await call(server, 'POST', '/api/flowers', {
    cookie: guest.cookie,
    body: message === undefined ? { spotId: spot.spotId } : { spotId: spot.spotId, message },
  });
  const value = valueOf<{
    flower: { flowerId: string; message: { messageId: string } | null };
  }>(result);
  return { flowerId: value.flower.flowerId, messageId: value.flower.message?.messageId ?? null };
}

/** Hides a message through U4's admin API (it publishes messageHidden). */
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
  const boundary = `----u6test${randomUUID().replace(/-/g, '')}`;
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
  const { body, contentType } = multipart(
    { uploadKey: `u6-key-${randomUUID().replace(/-/g, '')}`.slice(0, 40), consent: 'true' },
    await jpeg(),
  );
  const uploaded = await sendHttp(`${server.baseUrl}/api/photos`, {
    method: 'POST',
    headers: { 'content-type': contentType, cookie: guest.cookie, origin: TEST_ORIGIN },
    body,
  });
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
// The celebration frame answers
// ---------------------------------------------------------------------------

export interface FramePoolBody {
  mode: string;
  festivalEndedAt?: string | null;
  messages: Array<Record<string, unknown>>;
  photos: Array<Record<string, unknown>>;
  photosUnavailable: boolean;
  readAt: string;
}

export const guestFrame = (server: TestServer, guest: Pick<TestGuest, 'cookie'> | null) =>
  call(server, 'GET', '/api/festival/frame', { cookie: guest?.cookie ?? null });

export const venueFrame = (server: TestServer, cookie: string | null) =>
  call(server, 'GET', '/admin/api/venue/frame', { cookie });

export const festivalStatus = (server: TestServer, cookie: string | null) =>
  call(server, 'GET', '/admin/api/festival/status', { cookie });

export const heartbeat = (server: TestServer, cookie: string | null, origin?: string | null) =>
  call(server, 'POST', '/admin/api/venue/heartbeat', {
    cookie,
    ...(origin === undefined ? {} : { origin }),
  });
