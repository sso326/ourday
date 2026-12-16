// C3 subscription rule "a new guest connection beyond maxGuests is closed with
// GARDEN_FULL" (BR6.1, BR6.2). Written before the U1 change; runs the real hub.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { connectGarden, isClosedWith, isType, type GardenTestClient } from '../support/ws-client';
import { registerGuest, startTestServer, type TestServer } from '../support/test-server';

describe('C3 sessionClosed(GARDEN_FULL) with maxGuests 2', () => {
  let server: TestServer;
  const clients: GardenTestClient[] = [];

  beforeEach(async () => {
    server = await startTestServer({ maxGuests: 2 });
  });
  afterEach(async () => {
    await Promise.all(clients.splice(0).map((c) => c.close()));
    await server.close();
  });

  const open = async (cookie: string) => {
    const client = connectGarden(server, { cookie });
    clients.push(client);
    return client;
  };
  const ready = (client: GardenTestClient) => client.waitFor(isType('sessionReady'));

  it('closes the third new guest with GARDEN_FULL and tells nobody', async () => {
    const [a, b, c] = await Promise.all([
      registerGuest(server, '가득일'),
      registerGuest(server, '가득이'),
      registerGuest(server, '가득삼'),
    ]);
    const first = await open(a.cookie);
    await ready(first);
    const second = await open(b.cookie);
    await ready(second);

    const third = await open(c.cookie);
    await third.waitFor(isClosedWith('GARDEN_FULL'));
    const closed = await third.closed;
    expect(closed.code).toBe(4004);
    expect(third.messages.some(isType('sessionReady'))).toBe(false);

    const joined = await first.collect(isType('presenceJoined'), 200);
    expect(joined.map((m) => m.payload?.guestId)).not.toContain(c.guestId);
    expect(server.composed.u1.presence.getPresenceSnapshot()).toMatchObject({
      ok: true,
      value: { count: 2 },
    });
    expect(server.logger.events()).toContain('presence.garden_full');
  });

  it('a second connection of a guest already inside is not counted', async () => {
    const [a, b] = await Promise.all([
      registerGuest(server, '같은일'),
      registerGuest(server, '같은이'),
    ]);
    const first = await open(a.cookie);
    await ready(first);
    const second = await open(b.cookie);
    await ready(second);

    const again = await open(a.cookie);
    await ready(again);
    await first.waitFor(isClosedWith('OPENED_ELSEWHERE'));
    expect(again.messages.some(isClosedWith('GARDEN_FULL'))).toBe(false);
  });

  it('a venue connection is not counted, neither before nor after the garden is full', async () => {
    const registered = server.composed.u1.channel.registerChannelAuthorizer({
      role: 'venue',
      authorize: async (request) =>
        request.headers['x-test-venue'] === 'yes'
          ? { ok: true, value: { role: 'venue', guestId: null } }
          : { ok: false, error: { code: 'NOT_VENUE', retryable: false, message: 'no' } },
    });
    expect(registered.ok).toBe(true);
    // Venue screens connect on their own path since the U6 contract change (U6 BR3.2).
    const venuePath = { wsUrl: server.wsUrl.replace('/ws/garden', '/admin/ws/garden') };
    const openVenue = () => {
      const client = connectGarden(venuePath, { headers: { 'x-test-venue': 'yes' } });
      clients.push(client);
      return client;
    };
    const [a, b] = await Promise.all([
      registerGuest(server, '큰화일'),
      registerGuest(server, '큰화이'),
    ]);

    // A venue screen first: both guests still get in.
    await ready(openVenue());
    const first = await open(a.cookie);
    await ready(first);
    const second = await open(b.cookie);
    await ready(second);

    // The garden is full of guests: a venue screen still connects.
    const lateVenue = openVenue();
    await ready(lateVenue);
    expect(lateVenue.messages.some(isClosedWith('GARDEN_FULL'))).toBe(false);
    expect(server.composed.u1.presence.getPresenceSnapshot()).toMatchObject({
      ok: true,
      value: { count: 2 },
    });
  });

  it('BR6.2 a seat freed by a closed connection goes to the next new guest', async () => {
    const [a, b, c] = await Promise.all([
      registerGuest(server, '자리일'),
      registerGuest(server, '자리이'),
      registerGuest(server, '자리삼'),
    ]);
    const first = await open(a.cookie);
    await ready(first);
    const second = await open(b.cookie);
    await ready(second);

    await first.close();
    await second.waitFor(isType('presenceLeft'));

    const third = await open(c.cookie);
    const readyMessage = await ready(third);
    expect(readyMessage.type).toBe('sessionReady');
    expect(third.messages.some(isClosedWith('GARDEN_FULL'))).toBe(false);
  });
});
