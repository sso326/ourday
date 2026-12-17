// US6.1 Festival 켜고 끄기, Given/When/Then (stories.md AC6.1.1 to AC6.1.4).
// The 10-second limit of AC6.1.2 is checked by hand (accessibility-checklist); here the
// automatic test checks that every connection receives the change.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  call,
  changeMode,
  errorCodeOf,
  festivalOn,
  plantFlower,
  registerGuest,
  startFestival,
  startTestServer,
  valueOf,
  type TestServer,
} from '../support/test-server';
import { connectGuest, connectVenue, isMode } from '../support/ws-client';

let server: TestServer;
beforeEach(async () => {
  server = await startTestServer();
});
afterEach(async () => {
  await server.close();
});

describe('US6.1 Festival 켜고 끄기', () => {
  it('AC6.1.1 Given an admin on the mode tab, When the Festival is started, Then the garden mode is festival', async () => {
    const { cookie } = await adminCookie(server);
    const result = await startFestival(server, cookie);
    expect(valueOf<{ mode: string }>(result).mode).toBe('festival');
    const state = await server.composed.u3.gardenState.getGardenState();
    expect(state.ok && state.value.mode).toBe('festival');
  });

  it('AC6.1.2 Given two guests and the venue screen in the garden, When the Festival is started and ended, Then all three receive both changes', async () => {
    const { cookie } = await adminCookie(server);
    const a = await registerGuest(server, '수아');
    const b = await registerGuest(server, '민준');
    const clients = [
      await connectGuest(server, a.cookie),
      await connectGuest(server, b.cookie),
      await connectVenue(server, cookie),
    ];
    await festivalOn(server, cookie);
    await Promise.all(clients.map((c) => c.waitFor(isMode('festival'))));
    server.clock.advance(61_000);
    await changeMode(server, cookie, 'normal');
    await Promise.all(clients.map((c) => c.waitFor(isMode('normal'))));
    await Promise.all(clients.map((c) => c.close()));
  });

  it('AC6.1.3 Given flowers and messages, When the Festival is turned off, Then they are all still there', async () => {
    const { cookie } = await adminCookie(server);
    const a = await registerGuest(server, '수아');
    await plantFlower(server, a, '두 분 행복하세요');
    const before = await call(server, 'GET', '/api/flowers', { cookie: a.cookie });
    await festivalOn(server, cookie);
    server.clock.advance(61_000);
    await changeMode(server, cookie, 'normal');
    const after = await call(server, 'GET', '/api/flowers', { cookie: a.cookie });
    const flowers = (r: typeof before) =>
      valueOf<{ flowers: Array<{ flowerId: string; message: unknown }> }>(r).flowers;
    expect(flowers(after)).toEqual(flowers(before));
    expect(flowers(after)).toHaveLength(1);
  });

  it('AC6.1.4 Given a guest or someone not logged in, When they call the start API, Then it is refused and nothing changes', async () => {
    const a = await registerGuest(server, '수아');
    const asGuest = await startFestival(server, a.cookie);
    const anonymous = await call(server, 'POST', '/admin/api/festival/start', {});
    expect(asGuest.status).toBe(403);
    expect(errorCodeOf(asGuest)).toBe('NOT_ADMIN');
    expect(errorCodeOf(anonymous)).toBe('NOT_ADMIN');
    const state = await server.composed.u3.gardenState.getGardenState();
    expect(state.ok && state.value.mode).toBe('normal');
  });
});
