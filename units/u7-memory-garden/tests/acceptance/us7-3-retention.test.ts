// US7.3 보관 기한 뒤 지우기, server side of the Given/When/Then (stories.md AC7.3.1 to AC7.3.3;
// rules.md BR4.1 to BR4.7, BR4.9). Written before the U7 implementation (code generation plan
// Step 12). Time is a manual clock; the real U1 to U5 deletion steps run on PGlite and U5's
// memory photo store.
import { afterEach, describe, expect, it } from 'vitest';
import { BEFORE_CLOSE, CLOSES_AT } from '../support/manual-clock';
import {
  adminCookie,
  call,
  deleteAll,
  errorCodeOf,
  fillGarden,
  sendHttp,
  settledStatus,
  startTestServer,
  valueOf,
  type RetentionStatusBody,
  type TestServer,
} from '../support/test-server';
import { deletionRecordCount, guestTableCounts } from '../support/test-db';
import { connectSocket } from '../support/ws-client';

let server: TestServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

const photoKeys = (s: TestServer) =>
  [...(s.storage?.objects.keys() ?? [])].filter((k) => k.startsWith('photos/'));

describe('US7.3 보관 기한 뒤 지우기 (server)', () => {
  it('AC7.3.3 Given 1 ms before the retention end, When delete-all is called, Then it is RETENTION_NOT_REACHED, C7 is not called and no row goes', async () => {
    server = await startTestServer({ clockStart: BEFORE_CLOSE });
    const { cookie } = await adminCookie(server);
    await fillGarden(server, cookie);
    const before = await guestTableCounts(server.db);
    server.clock.setWall(new Date(Date.parse(CLOSES_AT) - 1).toISOString());

    const refused = await deleteAll(server, cookie);
    expect(refused.status).toBe(409);
    expect(errorCodeOf(refused)).toBe('RETENTION_NOT_REACHED');
    expect(await deletionRecordCount(server.db)).toBe(0);
    expect(await guestTableCounts(server.db)).toEqual(before);
    expect(photoKeys(server)).toHaveLength(6);
    expect(server.logger.find('retention.delete_all.refused')).toHaveLength(1);
  });

  it('AC7.3.1 Given the retention end has come, When /garden and the guest paths are asked for, Then /garden is the farewell page and the guest paths are 410, while /admin, /assets and /healthz still answer', async () => {
    server = await startTestServer({ clockStart: BEFORE_CLOSE });
    const { cookie } = await adminCookie(server);
    const garden = await fillGarden(server, cookie);
    server.clock.setWall(CLOSES_AT);

    const page = await sendHttp(`${server.baseUrl}/garden`);
    expect(page.status).toBe(200);
    expect(String(page.headers['content-type'])).toContain('text/html');
    expect(page.headers['cache-control']).toBe('no-store');
    expect(page.text).toContain('함께해 주셔서 고맙습니다');
    expect(page.text).toContain('2027년 2월 27일');
    expect(page.text).toMatch(/<a [^>]*href="https?:\/\//);
    expect(page.text).not.toContain('<script');
    expect(page.text).toContain('src="/assets/editorial/memory/mem-002-farewell.svg"');
    for (const guest of garden.guests) expect(page.text).not.toContain(guest.nickname);
    expect(page.text).not.toContain(garden.shownText);

    const [guest] = garden.guests;
    const gone = [
      await call(server, 'POST', '/api/guests', { body: { nickname: '새하객' } }),
      await call(server, 'POST', '/api/recovery', { body: { code: 'ABCD-EFGH' } }),
      await call(server, 'GET', '/api/flowers', { cookie: guest?.cookie ?? null }),
      await call(server, 'GET', '/api/photos', { cookie: guest?.cookie ?? null }),
    ];
    for (const answer of gone) {
      expect(answer.status).toBe(410);
      expect(errorCodeOf(answer)).toBe('RETENTION_ENDED');
      expect(answer.headers['cache-control']).toBe('no-store');
    }
    const socket = connectSocket(server.wsUrl, { cookie: guest?.cookie ?? null });
    expect(await socket.refusedWith).toBe(410);

    expect((await sendHttp(`${server.baseUrl}/admin`)).status).toBe(200);
    expect((await sendHttp(`${server.baseUrl}/assets/pixel/x.png`)).status).toBe(200);
    expect((await sendHttp(`${server.baseUrl}/healthz`)).status).toBe(200);
    expect(server.logger.find('retention.ended_request').length).toBeGreaterThan(0);
  });

  it('AC7.3.2 Given the retention end has passed (mode still normal, BR4.9), When delete-all runs, Then it starts with 202 and ends done with every guest table empty and photos/ empty', async () => {
    server = await startTestServer({ clockStart: BEFORE_CLOSE });
    const { cookie } = await adminCookie(server);
    await fillGarden(server, cookie);
    expect(Object.values(await guestTableCounts(server.db)).some((n) => n > 0)).toBe(true);
    server.clock.setWall(CLOSES_AT);

    const started = await deleteAll(server, cookie);
    expect(started.status).toBe(202);
    expect(valueOf<RetentionStatusBody>(started).phase).toBe('running');

    const done = await settledStatus(server, cookie);
    expect(done.phase).toBe('done');
    expect(done.warning).toBe(false);
    expect(done.stepsSkipped).toEqual([]);
    expect(done.completedAt).not.toBeNull();
    const counts = await guestTableCounts(server.db);
    expect(counts).toEqual({
      guest: 0,
      guest_credential: 0,
      recovery_lockout: 0,
      registration_throttle: 0,
      flower: 0,
      flower_message: 0,
      photo: 0,
    });
    expect(photoKeys(server)).toEqual([]);
    const state = await server.composed.u3.gardenState.getGardenState();
    expect(state.ok && state.value.mode).toBe('normal');
  });
});
