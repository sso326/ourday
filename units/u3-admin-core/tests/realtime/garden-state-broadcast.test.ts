// Two connected guests receive gardenStateChanged (BR2.5, AC6.1.2, AC7.1.1); reconnect reads C2.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCall,
  createAdmin,
  loginAdmin,
  registerGuest,
  startTestServer,
  type TestServer,
} from '../support/test-server';
import { connectGarden, isType, type GardenTestClient } from '../support/ws-client';

const TEN_SECONDS = 10_000;
const QUIET_MS = 400;

describe('gardenStateChanged on the garden channel', () => {
  let server: TestServer;
  let cookie: string;
  let clients: GardenTestClient[];
  let guestCookies: string[];

  const post = (path: string, body: unknown) => adminCall(server, 'POST', path, { cookie, body });
  const connect = async (guestCookie: string) => {
    const client = connectGarden(server, { cookie: guestCookie });
    clients.push(client);
    await client.waitFor(isType('sessionReady'));
    return client;
  };

  beforeEach(async () => {
    server = await startTestServer({ clockStart: '2027-02-27T04:00:00.000Z' });
    cookie = await loginAdmin(server, await createAdmin(server));
    clients = [];
    guestCookies = [];
    for (const name of ['첫째하객', '둘째하객'])
      guestCookies.push((await registerGuest(server, name)).cookie);
  });
  afterEach(async () => {
    await Promise.all(clients.map((c) => c.close()));
    await server.close();
  });

  it('both guests get the new mode within 10 seconds, with the end time and mode fields only', async () => {
    const [a, b] = await Promise.all(guestCookies.map(connect));
    expect((await post('/admin/api/garden/mode', { to: 'festival' })).status).toBe(200);
    for (const client of [a, b]) {
      const message = await client!.waitFor(isType('gardenStateChanged'), TEN_SECONDS);
      expect(message.payload).toEqual({
        mode: 'festival',
        photoUploadsOpen: false,
        modeChangedAt: '2027-02-27T04:00:00.000Z',
        undoableUntil: '2027-02-27T04:01:00.000Z',
        festivalEndedAt: null,
      });
    }
  });

  it('sends nothing for the same mode or the same switch value', async () => {
    const [a] = await Promise.all(guestCookies.map(connect));
    expect((await post('/admin/api/garden/mode', { to: 'normal' })).status).toBe(200);
    expect((await post('/admin/api/garden/photo-uploads', { open: false })).status).toBe(200);
    expect(await a!.collect(isType('gardenStateChanged'), QUIET_MS)).toEqual([]);
  });

  it('sends the undo and the photo switch too', async () => {
    const [a, b] = await Promise.all(guestCookies.map(connect));
    await post('/admin/api/garden/mode', { to: 'festival' });
    server.clock.advance(20_000);
    expect((await post('/admin/api/garden/mode/undo', {})).status).toBe(200);
    await post('/admin/api/garden/photo-uploads', { open: true });
    for (const client of [a, b]) {
      await client!.waitFor(
        (m) =>
          m.type === 'gardenStateChanged' &&
          m.payload?.mode === 'normal' &&
          m.payload?.photoUploadsOpen === true,
        TEN_SECONDS,
      );
      const changes = client!.messages
        .filter(isType('gardenStateChanged'))
        .map((m) => [m.payload?.mode, m.payload?.photoUploadsOpen, m.payload?.undoableUntil]);
      expect(changes).toEqual([
        ['festival', false, '2027-02-27T04:01:00.000Z'],
        ['normal', false, null],
        ['normal', true, null],
      ]);
    }
  });

  it('a guest that was away while the mode changed reads the current mode from C2 on reconnect', async () => {
    const first = await connect(guestCookies[0]!);
    await first.close();
    await post('/admin/api/garden/mode', { to: 'festival' });
    const again = connectGarden(server, { cookie: guestCookies[0]! });
    clients.push(again);
    const ready = await again.waitFor(isType('sessionReady'), TEN_SECONDS);
    expect(ready.payload?.gardenState).toMatchObject({ mode: 'festival' });
  });
});
