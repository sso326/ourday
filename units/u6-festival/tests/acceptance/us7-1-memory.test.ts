// US7.1 Memory Garden으로 바꾸기, server side of the Given/When/Then (stories.md AC7.1.1 to
// AC7.1.3). The change itself is U3's mode API (U3 rules); the mode tab reads the values
// that open or block the button from the U6 status API. The screen side is
// tests/client/acceptance/us7-1-memory.
import { afterEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  changeMode,
  errorCodeOf,
  festivalOn,
  festivalStatus,
  registerGuest,
  startTestServer,
  valueOf,
  type TestServer,
} from '../support/test-server';

let server: TestServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

interface StatusBody {
  festivalEndedAt: string | null;
  weddingDate: string;
  serverTime: string;
}

describe('US7.1 Memory Garden으로 바꾸기 (server)', () => {
  it('AC7.1.1 Given the Festival ended, When the mode tab reads the status, Then it gets festivalEndedAt and U3 accepts the change to memory', async () => {
    server = await startTestServer();
    const { cookie } = await adminCookie(server);
    await festivalOn(server, cookie);
    server.clock.advance(61_000);
    await changeMode(server, cookie, 'normal');
    const status = valueOf<StatusBody>(await festivalStatus(server, cookie));
    expect(status.festivalEndedAt).not.toBeNull();
    expect(status.weddingDate).toBe('2027-02-27');
    expect((await changeMode(server, cookie, 'memory')).status).toBe(200);
  });

  it('AC7.1.3 Given the Festival never ran before the wedding day is over, When memory is asked for, Then U3 refuses it', async () => {
    server = await startTestServer({ clockStart: '2027-02-27T10:00:00.000Z' });
    const { cookie } = await adminCookie(server);
    const status = valueOf<StatusBody>(await festivalStatus(server, cookie));
    expect(status.festivalEndedAt).toBeNull();
    expect(status.serverTime).toBe('2027-02-27T10:00:00.000Z');
    const refused = await changeMode(server, cookie, 'memory');
    expect(errorCodeOf(refused)).toBe('MODE_TRANSITION_NOT_ALLOWED');
  });

  it('AC7.1.2 Given a guest or no login, When the status or the mode change is called, Then both are refused', async () => {
    server = await startTestServer({ clockStart: '2027-02-28T01:00:00.000Z' });
    const guest = await registerGuest(server, '수아');
    expect(errorCodeOf(await festivalStatus(server, guest.cookie))).toBe('NOT_ADMIN');
    expect(errorCodeOf(await festivalStatus(server, null))).toBe('NOT_ADMIN');
    expect(errorCodeOf(await changeMode(server, guest.cookie, 'memory'))).toBe('NOT_ADMIN');
    const state = await server.composed.u3.gardenState.getGardenState();
    expect(state.ok && state.value.mode).toBe('normal');
  });
});
