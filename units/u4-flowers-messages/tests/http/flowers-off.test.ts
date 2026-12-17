// The flower feature off (BR1.6, functional-spec W9): the U4 server piece built on a
// database whose flower read keeps failing. U4 still starts; its guest and admin API
// check the guest or admin and the origin first, then answer FLOWERS_UNAVAILABLE (503);
// C8 and the C5 column answer INTERNAL; the C7 step deletes straight from the database;
// nothing is published. C1, C2, C3 and C6 are stand-ins built from the contracts.
import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AdminAccessApi } from '@contracts/admin-access';
import { err, ok } from '@contracts/common';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import type { Database } from '../../server/db/queryable';
import type { StartTimers } from '../../server/records/flower-start';
import { createU4ServerModule, type U4ServerModule } from '../../server/u4-server-module';
import { createCapturingLogger, type CapturingLogger } from '../support/capturing-logger';
import { createFakeChannel, guestProfile, type FakeChannel } from '../support/service-harness';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

const ORIGIN = 'https://garden.test';
const OTHER_ORIGIN = 'https://elsewhere.test';
const GUEST_COOKIE = 'ourday_guest=test-guest';
const ADMIN_COOKIE = 'ourday_admin=test-admin';

const instantTimers: StartTimers = {
  wait: async () => undefined,
  readDeadline: () => new Promise(() => undefined),
};

/** The test database, except that U4's start read (flower LEFT JOIN flower_message) fails. */
function withFailingFlowerRead(db: TestDatabase): Database {
  return {
    query: (sql, params) =>
      sql.includes('FROM flower f LEFT JOIN')
        ? Promise.reject(Object.assign(new Error('read timeout'), { code: '57014' }))
        : db.query(sql, params),
    transaction: (fn) => db.transaction(fn),
    close: () => db.close(),
  };
}

const guests: Pick<GuestIdentityApi, 'getGuestFromRequest' | 'getGuest'> = {
  getGuestFromRequest: async (request) =>
    request.headers.cookie === GUEST_COOKIE
      ? ok(guestProfile('g1', '민지'))
      : err('NO_CREDENTIAL', 'no guest credential'),
  getGuest: async (guestId) => ok(guestProfile(guestId, '민지')),
};

const adminAccess: AdminAccessApi = {
  requireAdmin: async (request) =>
    request.headers.cookie === ADMIN_COOKIE
      ? ok({ adminId: 'admin-1' })
      : err('NOT_ADMIN', 'not an admin'),
};

describe('U4 with the flower feature off (BR1.6)', () => {
  let db: TestDatabase;
  let logger: CapturingLogger;
  let channel: FakeChannel;
  let u4: U4ServerModule;
  let app: FastifyInstance;

  beforeEach(async () => {
    db = await createTestDatabase();
    await db.query("INSERT INTO flower VALUES ('f1', 'g1', 't17-10', now())");
    await db.query(
      "INSERT INTO flower_message (message_id, flower_id, text, created_at, updated_at) VALUES ('m1', 'f1', '꺼진 동안의 글', now(), now())",
    );
    await db.query("INSERT INTO flower VALUES ('f2', 'g2', 't16-10', now())");
    logger = createCapturingLogger();
    channel = createFakeChannel();
    u4 = await createU4ServerModule({
      db: withFailingFlowerRead(db),
      guests,
      gardenState: { getGardenState: async () => err('INTERNAL', 'not used', true) },
      channel,
      adminAccess,
      allowedOrigins: [ORIGIN],
      logger,
      startTimers: instantTimers,
    });
    app = Fastify({ logger: false });
    await u4.registerRoutes(app);
    await app.ready();
  });
  afterEach(async () => {
    await app.close();
    await db.close();
  });

  const send = (
    method: 'GET' | 'POST',
    url: string,
    options: { cookie?: string; origin?: string; body?: unknown } = {},
  ) =>
    app.inject({
      method,
      url,
      headers: {
        ...(options.cookie ? { cookie: options.cookie } : {}),
        origin: options.origin ?? ORIGIN,
        ...(method === 'POST' ? { 'content-type': 'application/json' } : {}),
      },
      ...(method === 'POST' ? { payload: JSON.stringify(options.body ?? {}) } : {}),
    });

  it('starts off after three failed reads, says so in the log, and keeps the message text out of it', () => {
    expect(u4.flowers).toBe('off');
    expect(logger.events()).toContain('flowers.disabled');
    expect(logger.events().filter((e) => e === 'flowers.load_retry')).toHaveLength(2);
    expect(logger.text()).not.toContain('꺼진 동안의 글');
  });

  it('checks the guest first (401), then answers FLOWERS_UNAVAILABLE (503, retryable) to every guest route', async () => {
    const unchecked = await send('GET', '/api/flowers');
    expect(unchecked.statusCode).toBe(401);
    expect(unchecked.json()).toMatchObject({ ok: false, error: { code: 'NO_CREDENTIAL' } });

    for (const [method, url, body] of [
      ['GET', '/api/flowers', undefined],
      ['POST', '/api/flowers', { spotId: 't15-10', message: '안녕' }],
      ['POST', '/api/flowers/mine/message', { text: '안녕' }],
    ] as const) {
      const answer = await send(method, url, { cookie: GUEST_COOKIE, body });
      expect(answer.statusCode, `${method} ${url}`).toBe(503);
      expect(answer.json()).toMatchObject({
        ok: false,
        error: { code: 'FLOWERS_UNAVAILABLE', retryable: true },
      });
      expect(answer.headers['cache-control']).toBe('no-store');
    }
  });

  it('still refuses a guest write from another origin before saying the flowers are off', async () => {
    const answer = await send('POST', '/api/flowers', {
      cookie: GUEST_COOKIE,
      origin: OTHER_ORIGIN,
      body: { spotId: 't15-10' },
    });
    expect(answer.statusCode).toBe(403);
    expect(answer.json()).toMatchObject({ error: { code: 'FORBIDDEN_ORIGIN' } });
  });

  it('checks the admin first, then answers FLOWERS_UNAVAILABLE to the admin message routes', async () => {
    const guestOnly = await send('GET', '/admin/api/messages', { cookie: GUEST_COOKIE });
    expect(guestOnly.statusCode).toBe(403);
    expect(guestOnly.json()).toMatchObject({ error: { code: 'NOT_ADMIN' } });
    const crossOrigin = await send('POST', '/admin/api/messages/m1/hide', {
      cookie: ADMIN_COOKIE,
      origin: OTHER_ORIGIN,
    });
    expect(crossOrigin.json()).toMatchObject({ error: { code: 'FORBIDDEN_ORIGIN' } });

    for (const [method, url] of [
      ['GET', '/admin/api/messages'],
      ['POST', '/admin/api/messages/m1/hide'],
      ['POST', '/admin/api/messages/m1/show'],
    ] as const) {
      const answer = await send(method, url, { cookie: ADMIN_COOKIE });
      expect(answer.statusCode, `${method} ${url}`).toBe(503);
      expect(answer.json()).toMatchObject({
        ok: false,
        error: { code: 'FLOWERS_UNAVAILABLE', retryable: true },
      });
      expect(answer.body).not.toContain('꺼진 동안의 글');
    }
  });

  it('checks the admin first, then answers FLOWERS_UNAVAILABLE to the venue flower read', async () => {
    const guestOnly = await send('GET', '/admin/api/flowers', { cookie: GUEST_COOKIE });
    expect(guestOnly.statusCode).toBe(403);
    expect(guestOnly.json()).toMatchObject({ error: { code: 'NOT_ADMIN' } });
    const answer = await send('GET', '/admin/api/flowers', { cookie: ADMIN_COOKIE });
    expect(answer.statusCode).toBe(503);
    expect(answer.json()).toMatchObject({
      ok: false,
      error: { code: 'FLOWERS_UNAVAILABLE', retryable: true },
    });
    expect(answer.body).not.toContain('꺼진 동안의 글');
  });

  it('answers INTERNAL (retryable) from all three C8 functions and the C5 column', async () => {
    const internal = { ok: false, error: { code: 'INTERNAL', retryable: true } };
    expect(await u4.recordsRead.listVisibleFlowers()).toMatchObject(internal);
    expect(await u4.recordsRead.countRecordsByGuest(['g1'])).toMatchObject(internal);
    expect(await u4.recordsRead.countFlowers()).toMatchObject(internal);
    expect(await u4.recordCount.countByGuest(['g1'])).toMatchObject(internal);
    expect(u4.recordCount).toMatchObject({ id: 'flowers-messages', label: '꽃·메시지' });
  });

  it('deletes a guest straight from the database (C7 still works), again with removed 0, and then everyone', async () => {
    expect(u4.deletionStep.id).toBe('records.flowers-messages');
    expect(await u4.deletionStep.deleteOne('g1')).toEqual({ ok: true, value: { removed: 2 } });
    const left = await db.query<{ flower_id: string }>('SELECT flower_id FROM flower');
    expect(left.rows.map((r) => r.flower_id)).toEqual(['f2']);
    const messages = await db.query('SELECT 1 FROM flower_message');
    expect(messages.rows).toHaveLength(0);
    expect(await u4.deletionStep.deleteOne('g1')).toEqual({ ok: true, value: { removed: 0 } });
    expect(await u4.deletionStep.deleteAll()).toEqual({ ok: true, value: { removed: 1 } });
  });

  it('sends no realtime message while off', async () => {
    await send('POST', '/api/flowers', { cookie: GUEST_COOKIE, body: { spotId: 't15-10' } });
    await send('POST', '/admin/api/messages/m1/hide', { cookie: ADMIN_COOKIE });
    await u4.deletionStep.deleteOne('g1');
    expect(channel.sent).toEqual([]);
  });
});
