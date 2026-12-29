import { expect, it } from 'vitest';
import { MEMORY_WALK_SOCKET_PATH } from '@contracts/garden-rooms';
import { registerGuest, startTestServer } from '../support/test-server';
import { connectGarden, isType, type GardenTestClient } from '../support/ws-client';

it('delivers Festival state to 50 real local websocket connections across both rooms', async () => {
  const server = await startTestServer();
  const clients: GardenTestClient[] = [];
  try {
    // Intentionally register sequentially; only the websocket connections are concurrent.
    const cookies: string[] = [];
    for (let i = 0; i < 50; i += 1) {
      if (i === 30) server.clock.advance(60_000); // preserve 30 registrations/min/IP limit
      const result = await registerGuest(server, { nickname: '하객' + i });
      expect(result.cookie).toBeTruthy();
      cookies.push(result.cookie!);
    }
    for (const [i, cookie] of cookies.entries()) {
      clients.push(connectGarden(server, { cookie, ...(i % 2 ? {path: MEMORY_WALK_SOCKET_PATH} : {}) }));
    }
    await Promise.all(clients.map(client => client.waitFor(isType('sessionReady'), 10_000)));
    expect(server.module.presence.getPresenceSnapshot()).toMatchObject({ ok: true, value: { count: 50 } });
    const published = server.module.channel.publish('gardenStateChanged', {
      mode: 'festival', photoUploadsOpen: false, modeChangedAt: '2027-02-27T03:00:00.000Z', undoableUntil: null,
    });
    expect(published).toMatchObject({ok: true, value: {sent: 50}});
    const notices = await Promise.all(clients.map(client => client.waitFor(isType('gardenStateChanged'), 10_000)));
    expect(notices.every(notice => notice.payload?.mode === 'festival')).toBe(true);
  } finally {
    await Promise.all(clients.map(client => client.close()));
    await server.close();
  }
}, 60_000);
