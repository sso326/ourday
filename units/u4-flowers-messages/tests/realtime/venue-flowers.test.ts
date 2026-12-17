// Flower changes reach the venue screen (U6 code generation plan Step 27, decided by both
// 2026-12-17). The venue screen holds the garden channel on /admin/ws/garden with the
// admin cookie (role venue, U6 BR3.2). U4 publishes through C3, which sends every
// publishable message to every connection of the channel, venue screens included, so U4
// needs no venue-only send. Checked here with a venue check like the one U6 registers.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { err, ok } from '@contracts/common';
import {
  adminCookie,
  call,
  plantFlower,
  registerGuest,
  startTestServer,
  valueOf,
  writeMessage,
  type FlowerView,
  type TestGuest,
  type TestServer,
} from '../support/test-server';
import { connectGarden, isType, type GardenTestClient } from '../support/ws-client';

const VENUE_SOCKET = '/admin/ws/garden';

describe('flowers on the venue screen connection', () => {
  let server: TestServer;
  let minji: TestGuest;
  let cookie: string;
  let venue: GardenTestClient;

  beforeEach(async () => {
    server = await startTestServer();
    const adminAccess = server.composed.u3.adminAccess;
    const registered = server.composed.u1.channel.registerChannelAuthorizer({
      role: 'venue',
      authorize: async (request) => {
        const admin = await adminAccess.requireAdmin(request);
        return admin.ok ? ok({ role: 'venue', guestId: null }) : err('NOT_AUTHORIZED', 'no');
      },
    });
    expect(registered.ok).toBe(true);
    minji = await registerGuest(server, '민지');
    cookie = (await adminCookie(server)).cookie;
    venue = connectGarden(server, { cookie, path: VENUE_SOCKET });
    await venue.waitFor(isType('sessionReady'));
  });
  afterEach(async () => {
    await venue.close();
    await server.close();
  });

  it('gets a new flower within 2 seconds', async () => {
    const planted = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, minji, { spotId: 't17-10', message: '축하해요' }),
    );
    const received = await venue.waitFor(isType('flowerPlanted'), 2_000);
    expect(received.payload).toMatchObject({
      flowerId: planted.flower.flowerId,
      spotId: 't17-10',
      nickname: '민지',
      message: { text: '축하해요' },
    });
  });

  it('gets message edits, and a hide without the text', async () => {
    const planted = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, minji, { spotId: 't17-10', message: '첫 글' }),
    );
    await writeMessage(server, minji, { text: '고친 글' });
    expect((await venue.waitFor(isType('messageUpdated'))).payload).toMatchObject({
      text: '고친 글',
    });
    const messageId = planted.flower.message?.messageId ?? '';
    await call(server, 'POST', `/admin/api/messages/${messageId}/hide`, { cookie });
    const hidden = await venue.waitFor(isType('messageHidden'));
    expect(JSON.stringify(hidden)).not.toContain('고친 글');
  });

  it('a guest cookie does not open the venue socket', async () => {
    const asGuest = connectGarden(server, { cookie: minji.cookie, path: VENUE_SOCKET });
    const closed = await asGuest.closed;
    expect(asGuest.messages.some((m) => m.type === 'sessionReady')).toBe(false);
    expect(closed.code).not.toBe(1000);
  });
});
