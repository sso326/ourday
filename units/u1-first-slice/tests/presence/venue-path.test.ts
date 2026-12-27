/**
 * Garden channel paths and roles (U6 functional design "공유 계약과 다른 폴더에 필요한 변경"
 * 2, U6 BR3.2): /ws/garden runs only the guest check, /admin/ws/garden only the venue check
 * a Unit registered through C3 registerChannelAuthorizer. The origin check is the same on
 * both. Venue connections are not counted and cannot send anything (ROLE_CAN_SEND).
 * The C3 shapes (ChannelAuthorizer, ROLE_CAN_SEND) are unchanged.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { err, ok } from '@contracts/common';
import { roomPortal } from '@contracts/garden-rooms';
import { ROLE_CAN_SEND } from '@contracts/garden-realtime';
import { createAuthorizerRegistry } from '../../server/presence/authorizers';
import {
  GARDEN_SOCKET_PATH,
  GARDEN_SOCKET_ROUTES,
  VENUE_SOCKET_PATH,
} from '../../server/presence/garden-socket';
import { registerGuest, startTestServer, type TestServer } from '../support/test-server';
import { connectGarden, isType, type GardenTestClient } from '../support/ws-client';

const VENUE_HEADER = { 'x-test-venue': 'yes' };

async function expectRefused(client: GardenTestClient): Promise<void> {
  const closed = await client.closed;
  expect(client.messages.map((m) => m.type)).toEqual(['sessionClosed']);
  expect(client.messages[0]?.payload).toEqual({ reason: 'NOT_AUTHORIZED' });
  expect(closed.code).toBeGreaterThanOrEqual(4000);
}

function registerVenue(server: TestServer): void {
  const registered = server.module.channel.registerChannelAuthorizer({
    role: 'venue',
    authorize: async (request) =>
      request.headers['x-test-venue'] === 'yes'
        ? ok({ role: 'venue', guestId: null })
        : err('NOT_ADMIN', 'not a venue screen'),
  });
  expect(registered.ok).toBe(true);
}

describe('garden channel paths', () => {
  it('serves the guest path and the venue path, each with its own roles', () => {
    expect(GARDEN_SOCKET_PATH).toBe('/ws/garden');
    expect(VENUE_SOCKET_PATH).toBe('/admin/ws/garden');
    expect(GARDEN_SOCKET_ROUTES).toEqual([
      { path: '/ws/garden', roles: ['guest'] },
      { path: '/ws/garden/memory-walk', roles: ['guest'], room: 'memory-walk' },
      { path: '/ws/garden/from-memory-walk', roles: ['guest'], room: 'garden', returning: true },
      { path: '/admin/ws/garden', roles: ['venue'] },
    ]);
  });
});

describe('garden channel roles per path', () => {
  let server: TestServer;
  let cookie: string | null;

  beforeEach(async () => {
    server = await startTestServer();
    cookie = (await registerGuest(server, { nickname: '민지' })).cookie;
  });
  afterEach(async () => {
    await server.close();
  });

  it('the second room requires guest credentials and keeps the venue and garden separate', async () => {
    registerVenue(server);
    const path = '/ws/garden/memory-walk';
    await expectRefused(connectGarden(server, { path, cookie: null, headers: VENUE_HEADER }));
    const venue = connectGarden(server, { path: VENUE_SOCKET_PATH, headers: VENUE_HEADER });
    await venue.waitFor(isType('sessionReady'));
    const walk = connectGarden(server, { path, cookie });
    const ready = await walk.waitFor(isType('sessionReady'));
    expect(ready.payload).toMatchObject({ self: { role: 'guest' }, snapshot: { count: 1 } });
    expect(await venue.collect(isType('presenceJoined'), 80)).toEqual([]);
    walk.send({ type: 'presenceSpeak', payload: { text: '산책 중이에요' } });
    await walk.waitFor(isType('presenceBubble'));
    expect(await venue.collect(isType('presenceBubble'), 80)).toEqual([]);
    await Promise.all([venue.close(), walk.close()]);
  });

  it('returns an authorized guest at the separate garden gate', async () => {
    const path = '/ws/garden/from-memory-walk';
    await expectRefused(connectGarden(server, { path, cookie: null }));
    const guest = connectGarden(server, { path, cookie });
    const ready = await guest.waitFor(isType('sessionReady'));
    expect(ready.payload).toMatchObject({ snapshot: { guests: [{ position: roomPortal('garden') }] } });
    await guest.close();
  });

  it('lets a venue screen in on /admin/ws/garden as role venue', async () => {
    registerVenue(server);
    const venue = connectGarden(server, { path: VENUE_SOCKET_PATH, headers: VENUE_HEADER });
    const ready = await venue.waitFor(isType('sessionReady'));
    expect(ready.payload).toMatchObject({ self: { role: 'venue', guestId: null } });
    await venue.close();
  });

  it('refuses a guest cookie on /admin/ws/garden: a guest never becomes a venue screen', async () => {
    registerVenue(server);
    await expectRefused(connectGarden(server, { path: VENUE_SOCKET_PATH, cookie }));
  });

  it('refuses the venue check on /ws/garden', async () => {
    registerVenue(server);
    await expectRefused(connectGarden(server, { cookie: null, headers: VENUE_HEADER }));
  });

  it('runs only the guest check on /ws/garden, even when the request also passes the venue check', async () => {
    registerVenue(server);
    const client = connectGarden(server, { cookie, headers: VENUE_HEADER });
    const ready = await client.waitFor(isType('sessionReady'));
    expect(ready.payload).toMatchObject({ self: { role: 'guest' } });
    await client.close();
  });

  it('refuses everyone on /admin/ws/garden while no venue check is registered', async () => {
    await expectRefused(connectGarden(server, { path: VENUE_SOCKET_PATH, headers: VENUE_HEADER }));
    await expectRefused(connectGarden(server, { path: VENUE_SOCKET_PATH, cookie }));
  });

  it('checks the origin the same way on both paths', async () => {
    registerVenue(server);
    await expectRefused(
      connectGarden(server, {
        path: VENUE_SOCKET_PATH,
        headers: VENUE_HEADER,
        origin: 'https://evil.example',
      }),
    );
    await expectRefused(
      connectGarden(server, { path: VENUE_SOCKET_PATH, headers: VENUE_HEADER, origin: null }),
    );
    await expectRefused(connectGarden(server, { cookie, origin: 'https://evil.example' }));
  });

  it('does not count a venue screen in the garden or in C10, and the venue screen sends nothing', async () => {
    registerVenue(server);
    const guest = connectGarden(server, { cookie });
    await guest.waitFor(isType('sessionReady'));
    const venue = connectGarden(server, { path: VENUE_SOCKET_PATH, headers: VENUE_HEADER });
    await venue.waitFor(isType('sessionReady'));

    expect(server.module.presence.getPresenceSnapshot()).toMatchObject({
      ok: true,
      value: { count: 1 },
    });
    expect(ROLE_CAN_SEND.venue).toEqual([]);
    venue.send({ type: 'presenceMove', payload: { x: 560, y: 520 } });
    expect(await guest.collect(isType('presenceMoved'), 300)).toEqual([]);
    // Nobody is told a venue screen "joined".
    expect(guest.messages.filter(isType('presenceJoined'))).toEqual([]);
    await Promise.all([guest.close(), venue.close()]);
  });

  it('a venue screen receives what the garden publishes, like a guest', async () => {
    registerVenue(server);
    const venue = connectGarden(server, { path: VENUE_SOCKET_PATH, headers: VENUE_HEADER });
    await venue.waitFor(isType('sessionReady'));
    const sent = server.module.channel.publish('gardenStateChanged', {
      mode: 'festival',
      photoUploadsOpen: false,
      modeChangedAt: '2027-02-27T05:00:00.000Z',
      undoableUntil: '2027-02-27T05:01:00.000Z',
    });
    expect(sent).toMatchObject({ ok: true });
    const changed = await venue.waitFor(isType('gardenStateChanged'));
    expect(changed.payload).toMatchObject({ mode: 'festival' });
    await venue.close();
  });
});

describe('authorizer registry with a role list', () => {
  const identity = {
    getGuestFromRequest: async () =>
      ok({
        guestId: 'guest-minji',
        nickname: '민지',
        avatar: {
          presetId: 'preset-1',
          parts: {
            skinTone: 'skin-1',
            hairStyle: 'hair-short',
            hairColor: 'hair-dark-brown',
            outfit: 'outfit-suit',
            outfitColor: 'outfit-forest',
            accessory: 'none',
          },
        },
        createdAt: '2027-01-05T03:00:00.000Z',
      }),
  } as unknown as Parameters<typeof createAuthorizerRegistry>[0];

  it('runs only the listed roles; without a list every role runs as before', async () => {
    const registry = createAuthorizerRegistry(identity);
    registry.register({
      role: 'venue',
      authorize: async () => ok({ role: 'venue', guestId: null }),
    });
    const request = { headers: {} };
    expect(await registry.authorize(request, ['venue'])).toMatchObject({
      ok: true,
      value: { grant: { role: 'venue' } },
    });
    expect(await registry.authorize(request, ['guest'])).toMatchObject({
      ok: true,
      value: { grant: { role: 'guest', guestId: 'guest-minji' } },
    });
    expect(await registry.authorize(request)).toMatchObject({
      ok: true,
      value: { grant: { role: 'guest' } },
    });
  });

  it('answers NOT_AUTHORIZED when no authorizer for the listed roles exists', async () => {
    const registry = createAuthorizerRegistry(identity);
    expect(await registry.authorize({ headers: {} }, ['venue'])).toMatchObject({
      ok: false,
      error: { code: 'NOT_AUTHORIZED' },
    });
  });
});
