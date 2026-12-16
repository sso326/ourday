// Realtime access control (team.md Testing Posture: access test, BR4.5, BR4.8, BR5.1, BR5.4).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { err, ok } from '@contracts/common';
import type { DeletionStep } from '@contracts/guest-deletion';
import { registerGuest, startTestServer, type TestServer } from '../support/test-server';
import { connectGarden, isType, type GardenTestClient } from '../support/ws-client';

function guestIdOf(json: unknown): string {
  return (json as { guest: { guestId: string } }).guest.guestId;
}

function step(server: TestServer, id: string): DeletionStep {
  const found = server.module.deletionSteps.find((s) => s.id === id);
  if (!found) throw new Error(`missing step ${id}`);
  return found;
}

async function expectRefused(client: GardenTestClient): Promise<void> {
  const closed = await client.closed;
  expect(client.messages.map((m) => m.type)).toEqual(['sessionClosed']);
  expect(client.messages[0]?.payload).toEqual({ reason: 'NOT_AUTHORIZED' });
  expect(closed.code).toBeGreaterThanOrEqual(4000);
}

describe('garden channel access', () => {
  let server: TestServer;
  let cookie: string | null;
  let guestId: string;

  beforeEach(async () => {
    server = await startTestServer();
    const registered = await registerGuest(server, { nickname: '민지' });
    cookie = registered.cookie;
    guestId = guestIdOf(registered.json);
  });
  afterEach(async () => {
    await server.close();
  });

  it('refuses a connection without a cookie or with an unknown secret', async () => {
    await expectRefused(connectGarden(server, { cookie: null }));
    await expectRefused(connectGarden(server, { cookie: 'ourday_guest=forged-secret' }));
  });

  it('refuses a secret put in the URL instead of the cookie', async () => {
    const secret = cookie?.split('=')[1] ?? '';
    await expectRefused(
      connectGarden(server, { cookie: null, path: `/ws/garden?ourday_guest=${secret}` }),
    );
  });

  it('refuses a revoked or expired credential', async () => {
    await server.module.identity.revokeCredentials(guestId);
    await expectRefused(connectGarden(server, { cookie }));

    const other = await registerGuest(server, { nickname: '하늘' });
    server.clock.setWall('2028-02-28T00:00:00.000Z');
    await expectRefused(connectGarden(server, { cookie: other.cookie }));
  });

  it('refuses a deleted guest', async () => {
    await step(server, 'identity.revoke-access').deleteOne(guestId);
    await step(server, 'identity.delete').deleteOne(guestId);
    await expectRefused(connectGarden(server, { cookie }));
  });

  it('refuses a foreign or missing origin even with a valid cookie (BR4.8)', async () => {
    await expectRefused(connectGarden(server, { cookie, origin: 'https://evil.example' }));
    await expectRefused(connectGarden(server, { cookie, origin: null }));
  });

  it('a venue connection cannot move anyone', async () => {
    server.module.channel.registerChannelAuthorizer({
      role: 'venue',
      authorize: async (request) =>
        request.headers['x-test-venue'] === 'yes'
          ? ok({ role: 'venue', guestId: null })
          : err('NOT_ADMIN', 'no'),
    });
    const guest = connectGarden(server, { cookie });
    await guest.waitFor(isType('sessionReady'));
    // Venue screens connect on their own path (U6 BR3.2).
    const venue = connectGarden(server, {
      path: '/admin/ws/garden',
      headers: { 'x-test-venue': 'yes' },
    });
    await venue.waitFor(isType('sessionReady'));

    venue.send({ type: 'presenceMove', payload: { x: 560, y: 520 } });
    expect(await guest.collect(isType('presenceMoved'), 300)).toEqual([]);
    expect(server.module.presence.getPresenceSnapshot()).toMatchObject({
      ok: true,
      value: { count: 1 },
    });
    await Promise.all([guest.close(), venue.close()]);
  });

  it('registering the guest role a second time is refused (DUPLICATE_ROLE)', () => {
    const again = server.module.channel.registerChannelAuthorizer({
      role: 'guest',
      authorize: async () => ok({ role: 'guest', guestId: 'someone' }),
    });
    expect(again).toMatchObject({ ok: false, error: { code: 'DUPLICATE_ROLE' } });
  });
});
