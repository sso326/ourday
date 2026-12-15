// Access control for U4's guest and admin APIs (team.md Testing Posture 접근 권한,
// AC4.3.4, AC4.5.2, AC4.5.4, AC8.1.3, FR10.2).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  call,
  errorCodeOf,
  OTHER_ORIGIN,
  plantFlower,
  readFlowers,
  registerGuest,
  setMode,
  startTestServer,
  valueOf,
  writeMessage,
  type FlowerView,
  type GuestFlowers,
  type TestGuest,
  type TestServer,
} from '../support/test-server';

describe('guest API access', () => {
  let server: TestServer;
  let minji: TestGuest;
  beforeEach(async () => {
    server = await startTestServer();
    minji = await registerGuest(server, '민지');
  });
  afterEach(async () => {
    await server.close();
  });

  const writes = (cookie?: string, origin?: string | null) => [
    call(server, 'POST', '/api/flowers', {
      ...(cookie ? { cookie } : {}),
      ...(origin === undefined ? {} : { origin }),
      body: { spotId: 't17-10' },
    }),
    call(server, 'POST', '/api/flowers/mine/message', {
      ...(cookie ? { cookie } : {}),
      ...(origin === undefined ? {} : { origin }),
      body: { text: '글' },
    }),
  ];

  it('refuses every call without a guest cookie (NO_CREDENTIAL, 401)', async () => {
    const answers = await Promise.all([...writes(), call(server, 'GET', '/api/flowers')]);
    for (const a of answers) {
      expect(a.status).toBe(401);
      expect(errorCodeOf(a)).toBe('NO_CREDENTIAL');
    }
  });

  it('refuses a revoked guest credential', async () => {
    await server.composed.u1.identity.revokeCredentials(minji.guestId);
    const answers = await Promise.all([...writes(minji.cookie), readFlowers(server, minji)]);
    for (const a of answers) {
      expect(a.status).toBe(401);
      expect(errorCodeOf(a)).toBe('CREDENTIAL_REVOKED');
    }
    expect(await server.composed.u4.recordsRead.countFlowers()).toEqual({
      ok: true,
      value: { planted: 0, spots: 360 },
    });
  });

  it('refuses writes from another origin or without an Origin header (FORBIDDEN_ORIGIN)', async () => {
    for (const origin of [OTHER_ORIGIN, null, 'null']) {
      for (const a of await Promise.all(writes(minji.cookie, origin))) {
        expect(a.status).toBe(403);
        expect(errorCodeOf(a)).toBe('FORBIDDEN_ORIGIN');
      }
    }
    // A read needs no Origin header.
    expect(
      (await call(server, 'GET', '/api/flowers', { cookie: minji.cookie, origin: null })).status,
    ).toBe(200);
  });

  it("writes only on the guest's own flower, whatever ids the body carries (AC4.3.4)", async () => {
    const junho = await registerGuest(server, '준호');
    const theirs = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, junho, { spotId: 't16-10', message: '준호 글' }),
    ).flower;
    const mine = await plantFlower(server, minji, {
      spotId: 't17-10',
      guestId: junho.guestId,
      flowerId: theirs.flowerId,
    });
    expect(valueOf<{ flower: FlowerView }>(mine).flower.nickname).toBe('민지');
    await writeMessage(server, minji, {
      text: '내 글',
      messageId: theirs.message?.messageId,
      guestId: junho.guestId,
    });
    const read = valueOf<GuestFlowers>(await readFlowers(server, junho));
    expect(read.flowers.find((f) => f.flowerId === theirs.flowerId)?.message?.text).toBe('준호 글');
  });

  it('never shows a hidden message text to any guest, the author included (AC4.5.2)', async () => {
    const flower = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, minji, { spotId: 't17-10', message: '아무도 못 볼 글' }),
    ).flower;
    const { cookie } = await adminCookie(server);
    await call(server, 'POST', `/admin/api/messages/${flower.message?.messageId}/hide`, { cookie });
    const junho = await registerGuest(server, '준호');
    for (const answer of [
      await readFlowers(server, minji),
      await readFlowers(server, junho),
      await plantFlower(server, minji, { spotId: 't16-10' }),
      await writeMessage(server, minji, { text: '다른 글' }),
    ]) {
      expect(answer.text).not.toContain('아무도 못 볼 글');
    }
  });
});

describe('guest writes in Memory Garden (FR10.2)', () => {
  it('refuses planting and writing with MODE_CLOSED, and reads say writable false', async () => {
    // The day after the wedding (Korea time), so normal -> memory is allowed (U3 BR2.4).
    const server = await startTestServer({ clockStart: '2027-02-28T03:00:00.000Z' });
    try {
      const minji = await registerGuest(server, '민지');
      await plantFlower(server, minji, { spotId: 't17-10' });
      const { cookie } = await adminCookie(server);
      await setMode(server, cookie, 'memory');
      const junho = await registerGuest(server, '준호');
      expect(errorCodeOf(await plantFlower(server, junho, { spotId: 't16-10' }))).toBe(
        'MODE_CLOSED',
      );
      expect(errorCodeOf(await writeMessage(server, minji, { text: '추억' }))).toBe('MODE_CLOSED');
      // The mode is checked before BR2.3, so a guest who planted gets MODE_CLOSED too.
      expect(errorCodeOf(await plantFlower(server, minji, { spotId: 't16-10' }))).toBe(
        'MODE_CLOSED',
      );
      const read = valueOf<GuestFlowers>(await readFlowers(server, minji));
      expect(read.writable).toBe(false);
      expect(read.flowers).toHaveLength(1);
    } finally {
      await server.close();
    }
  });
});

describe('admin API access (AC4.5.4, AC8.1.3)', () => {
  let server: TestServer;
  let messageId: string;
  let minji: TestGuest;
  beforeEach(async () => {
    server = await startTestServer();
    minji = await registerGuest(server, '민지');
    messageId =
      valueOf<{ flower: FlowerView }>(
        await plantFlower(server, minji, { spotId: 't17-10', message: '글' }),
      ).flower.message?.messageId ?? '';
  });
  afterEach(async () => {
    await server.close();
  });

  const routes = (): Array<['GET' | 'POST', string]> => [
    ['GET', '/admin/api/messages'],
    ['POST', `/admin/api/messages/${messageId}/hide`],
    ['POST', `/admin/api/messages/${messageId}/show`],
  ];

  it('refuses a guest cookie and no login with NOT_ADMIN', async () => {
    for (const [method, path] of routes()) {
      expect(errorCodeOf(await call(server, method, path, { cookie: minji.cookie }))).toBe(
        'NOT_ADMIN',
      );
      expect(errorCodeOf(await call(server, method, path))).toBe('NOT_ADMIN');
    }
  });

  it('refuses an admin session older than 60 days with SESSION_EXPIRED', async () => {
    const { cookie } = await adminCookie(server);
    server.clock.advance(61 * 24 * 60 * 60 * 1000);
    for (const [method, path] of routes()) {
      const answer = await call(server, method, path, { cookie });
      expect(answer.status).toBe(401);
      expect(errorCodeOf(answer)).toBe('SESSION_EXPIRED');
    }
  });

  it('refuses admin writes from another origin, after the admin check passed', async () => {
    const { cookie } = await adminCookie(server);
    const answer = await call(server, 'POST', `/admin/api/messages/${messageId}/hide`, {
      cookie,
      origin: OTHER_ORIGIN,
    });
    expect(errorCodeOf(answer)).toBe('FORBIDDEN_ORIGIN');
    const list = await call(server, 'GET', '/admin/api/messages', { cookie, origin: null });
    expect(list.status).toBe(200);
    expect(valueOf<{ messages: Array<{ hidden: boolean }> }>(list).messages[0]?.hidden).toBe(false);
  });
});
