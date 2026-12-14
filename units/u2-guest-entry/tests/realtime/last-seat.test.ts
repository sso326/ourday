// BR6.1: two new guests racing for the last seat; only one gets in (real composed server).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { connectGarden, isClosedWith, isType, type GardenTestClient } from '../support/ws-client';
import { registerGuest, startTestServer, type TestServer } from '../support/test-server';

describe('the last seat (maxGuests 2)', () => {
  let server: TestServer;
  const clients: GardenTestClient[] = [];

  beforeEach(async () => {
    server = await startTestServer({ maxGuests: 2 });
  });
  afterEach(async () => {
    await Promise.all(clients.splice(0).map((c) => c.close()));
    await server.close();
  });

  const outcome = (client: GardenTestClient) =>
    Promise.race([
      client.waitFor(isType('sessionReady'), 5_000).then(() => 'in' as const),
      client.waitFor(isClosedWith('GARDEN_FULL'), 5_000).then(() => 'full' as const),
    ]);

  it('lets exactly one of two simultaneous new guests in', async () => {
    const [inside, first, second] = await Promise.all([
      registerGuest(server, '먼저온'),
      registerGuest(server, '동시일'),
      registerGuest(server, '동시이'),
    ]);
    const sitting = connectGarden(server, { cookie: inside.cookie });
    clients.push(sitting);
    await sitting.waitFor(isType('sessionReady'));

    const a = connectGarden(server, { cookie: first.cookie });
    const b = connectGarden(server, { cookie: second.cookie });
    clients.push(a, b);
    const results = await Promise.all([outcome(a), outcome(b)]);

    expect([...results].sort()).toEqual(['full', 'in']);
    expect(server.composed.u1.presence.getPresenceSnapshot()).toMatchObject({
      ok: true,
      value: { count: 2 },
    });
    // Wait a moment for any late message, then: the guest inside saw exactly one newcomer.
    await sitting.collect(() => false, 200);
    expect(sitting.messages.filter(isType('presenceJoined'))).toHaveLength(1);
  });

  it('many new guests at once never push the count over the limit', async () => {
    const guests = await Promise.all(
      ['다수일', '다수이', '다수삼', '다수사', '다수오'].map((n) => registerGuest(server, n)),
    );
    const sockets = guests.map((g) => connectGarden(server, { cookie: g.cookie }));
    clients.push(...sockets);
    const results = await Promise.all(sockets.map(outcome));
    expect(results.filter((r) => r === 'in')).toHaveLength(2);
    expect(results.filter((r) => r === 'full')).toHaveLength(3);
  });
});
