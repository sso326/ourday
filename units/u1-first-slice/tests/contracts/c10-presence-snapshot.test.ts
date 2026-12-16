// C10 contract: a guest with two connections counts once; venue screens are not counted.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { err, ok } from '@contracts/common';
import { presenceSnapshotSchema } from '@contracts/presence-read';
import { registerGuest, startTestServer, type TestServer } from '../support/test-server';
import { connectGarden, isType } from '../support/ws-client';

describe('C10 getPresenceSnapshot', () => {
  let server: TestServer;

  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  it('is empty when nobody is connected', () => {
    const snapshot = server.module.presence.getPresenceSnapshot();
    expect(snapshot).toEqual(ok({ count: 0, guests: [] }));
  });

  it('counts a guest with two tabs once and reports their profile and position', async () => {
    const minji = await registerGuest(server, { nickname: '민지' });
    const tab1 = connectGarden(server, { cookie: minji.cookie });
    await tab1.waitFor(isType('sessionReady'));
    const tab2 = connectGarden(server, { cookie: minji.cookie });
    await tab2.waitFor(isType('sessionReady'));
    await tab1.closed;

    const snapshot = server.module.presence.getPresenceSnapshot();
    expect(snapshot.ok).toBe(true);
    if (!snapshot.ok) return;
    expect(presenceSnapshotSchema.safeParse(snapshot.value).success).toBe(true);
    expect(snapshot.value.count).toBe(1);
    expect(snapshot.value.guests).toHaveLength(1);
    expect(snapshot.value.guests[0]).toMatchObject({
      nickname: '민지',
      position: { x: 560, y: 528 },
    });
    await tab2.close();
  });

  it('does not count venue connections, and counts distinct guests', async () => {
    const registered = server.module.channel.registerChannelAuthorizer({
      role: 'venue',
      authorize: async (request) =>
        request.headers['x-test-venue'] === 'yes'
          ? ok({ role: 'venue', guestId: null })
          : err('NOT_ADMIN', 'not a venue screen'),
    });
    expect(registered.ok).toBe(true);

    const a = await registerGuest(server, { nickname: '민지' });
    const b = await registerGuest(server, { nickname: '하늘' });
    // Venue screens connect on their own path (U6 BR3.2).
    const venue = connectGarden(server, {
      path: '/admin/ws/garden',
      headers: { 'x-test-venue': 'yes' },
    });
    await venue.waitFor(isType('sessionReady'));
    const clientA = connectGarden(server, { cookie: a.cookie });
    const clientB = connectGarden(server, { cookie: b.cookie });
    await clientA.waitFor(isType('sessionReady'));
    await clientB.waitFor(isType('sessionReady'));

    const snapshot = server.module.presence.getPresenceSnapshot();
    expect(snapshot.ok && snapshot.value.count).toBe(2);
    expect(snapshot.ok && snapshot.value.guests.map((g) => g.nickname).sort()).toEqual([
      '민지',
      '하늘',
    ]);

    await Promise.all([venue.close(), clientA.close(), clientB.close()]);
  });
});
