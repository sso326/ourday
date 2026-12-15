/**
 * U1+U3+U2+U4+U5 test server built with the real apps/web composition (compose.ts).
 * Listens on 127.0.0.1, port 0 (NFR6). Each test file starts and closes its own.
 * The photo store is U5's memory store (no Tigris, no secrets); the asset catalog
 * is the real assets/asset-catalog.json.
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
import { createMemoryPhotoStorage, type MemoryPhotoStorage } from './test-storage';

/** The only origin the test server accepts. */
export const TEST_ORIGIN = 'https://garden.test';
/** An origin that is not allowed. */
export const OTHER_ORIGIN = 'https://elsewhere.test';
/** Test-only HMAC key for client address hashing. Not a real secret. */
export const TEST_IP_HASH_SECRET = 'test-only-client-ip-hash-secret';
/** Test-only HMAC key for recovery codes (U2, 32+ bytes). Not a real secret. */
export const TEST_RECOVERY_HASH_SECRET = 'test-only-recovery-hash-secret-u5-0123456789';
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
  /** null when the server was started with no photo store (U5 off). */
  readonly storage: MemoryPhotoStorage | null;
  readonly composed: ComposedServer;
  close(): Promise<void>;
}

export interface StartOptions {
  readonly clockStart?: string;
  /** null starts U5 with no photo store configured (U5 off, plan Step 15). */
  readonly storage?: MemoryPhotoStorage | null;
  /** Why U5 is off (photoStorageOffReason), when `storage` is null. */
  readonly storageOffReason?: string;
  /**
   * U3 starts with photo uploads closed (photo_uploads_open default false). The test
   * server opens them through C2 unless this is false.
   */
  readonly uploadsOpen?: boolean;
}

export async function startTestServer(options: StartOptions = {}): Promise<TestServer> {
  const db = await createTestDatabase();
  const clock = new ManualClock(options.clockStart);
  const logger = createCapturingLogger();
  const storage = options.storage === undefined ? createMemoryPhotoStorage() : options.storage;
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
    ...(options.storageOffReason === undefined
      ? {}
      : { photoStorageOffReason: options.storageOffReason }),
  });
  await composed.registerRoutes(app);
  if (options.uploadsOpen !== false) {
    const opener = await createAdmin({ db, clock });
    const opened = await composed.u3.gardenState.setPhotoUploadsOpen(opener.adminId, true);
    if (!opened.ok) throw new Error(`could not open photo uploads: ${opened.error.code}`);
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
    close: async () => {
      composed.close();
      await app.close();
      await db.close();
    },
  };
}

/** The composed U5 module (always there when the test server started it). */
export function u5Of(server: Pick<TestServer, 'composed'>) {
  const module = server.composed.u5;
  if (module === null) throw new Error('U5 was not composed');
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

export function errorOf(result: HttpResult): { code?: string; retryable?: boolean } | undefined {
  return (result.json as { error?: { code?: string; retryable?: boolean } } | null)?.error;
}

export interface Call {
  readonly cookie?: string | null;
  /** null sends no Origin header. Defaults to TEST_ORIGIN. */
  readonly origin?: string | null;
  readonly body?: unknown;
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
  const body = method === 'POST' ? JSON.stringify(options.body ?? {}) : undefined;
  if (body !== undefined && headers['content-type'] === undefined)
    headers['content-type'] = 'application/json';
  return sendHttp(`${server.baseUrl}${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body }),
  });
}

// ---------------------------------------------------------------------------
// Multipart upload bodies (the order the guest app sends: uploadKey, consent, file)
// ---------------------------------------------------------------------------

export type UploadPart =
  | { readonly kind: 'field'; readonly name: string; readonly value: string }
  | {
      readonly kind: 'file';
      readonly name?: string;
      readonly filename?: string;
      readonly type?: string;
      readonly bytes: Uint8Array;
    };

/** Builds a multipart/form-data body from parts in the given order. */
export function multipartBody(parts: readonly UploadPart[]): {
  body: Buffer;
  contentType: string;
} {
  const boundary = `----u5test${randomUUID().replace(/-/g, '')}`;
  const chunks: Buffer[] = [];
  for (const part of parts) {
    chunks.push(Buffer.from(`--${boundary}\r\n`, 'latin1'));
    if (part.kind === 'field') {
      chunks.push(
        Buffer.from(
          `Content-Disposition: form-data; name="${part.name}"\r\n\r\n${part.value}\r\n`,
          'utf8',
        ),
      );
    } else {
      chunks.push(
        Buffer.from(
          `Content-Disposition: form-data; name="${part.name ?? 'file'}"; filename="${part.filename ?? 'photo.jpg'}"\r\n` +
            `Content-Type: ${part.type ?? 'image/jpeg'}\r\n\r\n`,
          'utf8',
        ),
        Buffer.from(part.bytes),
        Buffer.from('\r\n', 'latin1'),
      );
    }
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`, 'latin1'));
  return { body: Buffer.concat(chunks), contentType: `multipart/form-data; boundary=${boundary}` };
}

let uploadKeyCounter = 0;

/** A fresh upload key (16 to 64 characters, as the guest app makes them). */
export function newUploadKey(): string {
  uploadKeyCounter += 1;
  return `key-${uploadKeyCounter}-${randomUUID().replace(/-/g, '')}`.slice(0, 48);
}

export interface UploadOptions {
  readonly uploadKey?: string;
  /** Default true. */
  readonly consent?: boolean;
  readonly origin?: string | null;
  /** Replaces the usual three parts (uploadKey, consent, file). */
  readonly parts?: readonly UploadPart[];
  readonly filename?: string;
  readonly type?: string;
}

/** POST /api/photos as the guest app does. */
export function uploadPhoto(
  server: Pick<TestServer, 'baseUrl'>,
  guest: Pick<TestGuest, 'cookie'> | null,
  bytes: Uint8Array,
  options: UploadOptions = {},
): Promise<HttpResult> {
  const parts: readonly UploadPart[] = options.parts ?? [
    { kind: 'field', name: 'uploadKey', value: options.uploadKey ?? newUploadKey() },
    { kind: 'field', name: 'consent', value: String(options.consent ?? true) },
    {
      kind: 'file',
      bytes,
      ...(options.filename ? { filename: options.filename } : {}),
      ...(options.type ? { type: options.type } : {}),
    },
  ];
  const { body, contentType } = multipartBody(parts);
  const headers: Record<string, string> = { 'content-type': contentType };
  if (guest) headers.cookie = guest.cookie;
  if (options.origin !== null) headers.origin = options.origin ?? TEST_ORIGIN;
  return sendHttp(`${server.baseUrl}/api/photos`, { method: 'POST', headers, body });
}

export interface GuestPhotoView {
  photoId: string;
  nickname: string;
  approvedAt: string;
  url: string;
  thumbUrl: string;
  urlExpiresAt: string;
}

export interface GuestPhotos {
  photos: GuestPhotoView[];
  myPendingCount: number;
}

export interface UploadAnswer {
  alreadyUploaded: boolean;
  myPendingCount: number;
}

export const readPhotos = (server: Pick<TestServer, 'baseUrl'>, guest: Pick<TestGuest, 'cookie'>) =>
  call(server, 'GET', '/api/photos', { cookie: guest.cookie });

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
      registrationKey: `u5-test-registration-key-${Date.now()}-${keyCounter}-abcdef`,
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

/** Changes the garden mode through U3's admin API (C2 owner). */
export async function setMode(
  server: TestServer,
  cookie: string,
  to: 'normal' | 'festival' | 'memory',
): Promise<void> {
  const result = await call(server, 'POST', '/admin/api/garden/mode', { cookie, body: { to } });
  if (result.status !== 200) throw new Error(`mode change failed: ${result.status} ${result.text}`);
}

/** Opens or closes photo uploads through U5's admin API (it calls U3's C2). */
export function setUploads(server: TestServer, cookie: string, open: boolean) {
  return call(server, 'POST', '/admin/api/photos/uploads', { cookie, body: { open } });
}

export interface AdminPhotoView {
  photoId: string;
  nickname: string;
  status: 'pending' | 'approved' | 'rejected';
  uploadedAt: string;
  reviewedAt: string | null;
  url: string;
  thumbUrl: string;
  urlExpiresAt: string;
  width: number;
  height: number;
}

export interface AdminPhotos {
  counts: { pending: number; approved: number; rejected: number };
  photos: AdminPhotoView[];
  uploadsOpen: boolean;
}

export const adminPhotos = (
  server: TestServer,
  cookie: string,
  status: 'pending' | 'approved' | 'rejected' = 'pending',
) => call(server, 'GET', `/admin/api/photos?status=${status}`, { cookie });

export const reviewPhoto = (server: TestServer, cookie: string, photoId: string, to: string) =>
  call(server, 'POST', `/admin/api/photos/${encodeURIComponent(photoId)}/review`, {
    cookie,
    body: { to },
  });

/** Uploads one photo and returns the new photo id from the admin pending list. */
export async function uploadAndFindId(
  server: TestServer,
  guest: TestGuest,
  cookie: string,
  bytes: Uint8Array,
): Promise<string> {
  const before = new Set(
    valueOf<AdminPhotos>(await adminPhotos(server, cookie)).photos.map((p) => p.photoId),
  );
  const uploaded = await uploadPhoto(server, guest, bytes);
  if (uploaded.status !== 200)
    throw new Error(`upload failed: ${uploaded.status} ${uploaded.text}`);
  const after = valueOf<AdminPhotos>(await adminPhotos(server, cookie)).photos;
  const fresh = after.find((p) => !before.has(p.photoId));
  if (!fresh) throw new Error('uploaded photo not in the pending list');
  return fresh.photoId;
}

/** Deletes one guest through U3's admin API (C7 run with every registered step). */
export async function deleteGuest(server: TestServer, cookie: string, guestId: string) {
  return call(server, 'POST', '/admin/api/deletions', {
    cookie,
    body: { guestId, requestedOn: null },
  });
}
