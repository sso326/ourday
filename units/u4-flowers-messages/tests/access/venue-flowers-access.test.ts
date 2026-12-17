// The venue screen's flower read (U6 code generation plan Step 26, decided by both 2026-12-17):
//
//   GET /admin/api/flowers   { flowers }   read only, admin cookie (Path=/admin)
//
// C6 requireAdmin runs first, so a guest cookie or no login is refused (NOT_ADMIN) and an old
// admin session is SESSION_EXPIRED. The list follows the guest view's rules: a hidden
// message's text never leaves (message null, BR4.4) and no guest id is in the answer.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  call,
  errorCodeOf,
  plantFlower,
  registerGuest,
  startTestServer,
  valueOf,
  type FlowerView,
  type TestGuest,
  type TestServer,
} from '../support/test-server';

const VENUE_FLOWERS = '/admin/api/flowers';
const SESSION_OVER_MS = 61 * 24 * 60 * 60 * 1000;

describe('GET /admin/api/flowers (venue screen)', () => {
  let server: TestServer;
  let minji: TestGuest;
  let junho: TestGuest;
  let cookie: string;

  beforeEach(async () => {
    server = await startTestServer();
    minji = await registerGuest(server, '민지');
    junho = await registerGuest(server, '준호');
    cookie = (await adminCookie(server)).cookie;
  });
  afterEach(async () => {
    await server.close();
  });

  it('gives an admin every visible flower, the same list a guest sees', async () => {
    await plantFlower(server, minji, { spotId: 't17-10', message: '축하해요' });
    await plantFlower(server, junho, { spotId: 't16-10' });
    const answer = await call(server, 'GET', VENUE_FLOWERS, { cookie });
    expect(answer.status).toBe(200);
    expect(answer.headers['cache-control']).toBe('no-store');
    const { flowers } = valueOf<{ flowers: FlowerView[] }>(answer);
    expect(flowers.map((f) => [f.spotId, f.nickname, f.message?.text ?? null]).sort()).toEqual([
      ['t16-10', '준호', null],
      ['t17-10', '민지', '축하해요'],
    ]);
    const guestView = valueOf<{ flowers: FlowerView[] }>(
      await call(server, 'GET', '/api/flowers', { cookie: minji.cookie }),
    );
    expect(flowers).toEqual(guestView.flowers);
  });

  it('never carries a hidden message text, a guest id, or a "my flower"', async () => {
    const planted = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, minji, { spotId: 't17-10', message: '숨길 글' }),
    );
    const messageId = planted.flower.message?.messageId ?? '';
    const hidden = await call(server, 'POST', `/admin/api/messages/${messageId}/hide`, { cookie });
    expect(hidden.status).toBe(200);
    const answer = await call(server, 'GET', VENUE_FLOWERS, { cookie });
    expect(answer.text).not.toContain('숨길 글');
    expect(answer.text).not.toContain(minji.guestId);
    expect(answer.text).not.toContain('guestId');
    expect(answer.text).not.toContain('myFlowerId');
    expect(valueOf<{ flowers: FlowerView[] }>(answer).flowers[0]?.message).toBeNull();
  });

  it('refuses a guest cookie and no login with NOT_ADMIN (403)', async () => {
    for (const asked of [
      await call(server, 'GET', VENUE_FLOWERS, { cookie: minji.cookie }),
      await call(server, 'GET', VENUE_FLOWERS),
    ]) {
      expect(asked.status).toBe(403);
      expect(errorCodeOf(asked)).toBe('NOT_ADMIN');
    }
  });

  it('refuses an admin session older than 60 days with SESSION_EXPIRED (401)', async () => {
    server.clock.advance(SESSION_OVER_MS);
    const answer = await call(server, 'GET', VENUE_FLOWERS, { cookie });
    expect(answer.status).toBe(401);
    expect(errorCodeOf(answer)).toBe('SESSION_EXPIRED');
  });

  it('is read only: no write route sits on that path', async () => {
    const write = await call(server, 'POST', VENUE_FLOWERS, {
      cookie,
      body: { spotId: 't17-10' },
    });
    expect(write.status).toBe(404);
    const list = valueOf<{ flowers: FlowerView[] }>(
      await call(server, 'GET', VENUE_FLOWERS, { cookie }),
    );
    expect(list.flowers).toEqual([]);
  });

  it('works without a guest cookie on the path the admin cookie travels (Path=/admin)', async () => {
    await plantFlower(server, minji, { spotId: 't17-10' });
    const both = await call(server, 'GET', VENUE_FLOWERS, { cookie: `${cookie}; ${minji.cookie}` });
    expect(valueOf<{ flowers: FlowerView[] }>(both).flowers).toHaveLength(1);
  });
});
