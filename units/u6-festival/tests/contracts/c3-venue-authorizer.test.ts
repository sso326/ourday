// C3 as U6 uses it (BR3.2): U6 registers the venue check once through
// registerChannelAuthorizer; it is C6 requireAdmin, so an admin cookie connects to
// /admin/ws/garden as venue and a guest cookie or no cookie does not.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  registerGuest,
  startTestServer,
  type TestServer,
} from '../support/test-server';
import { connectSocket, connectVenue, isType, type ReceivedMessage } from '../support/ws-client';

let server: TestServer;
beforeEach(async () => {
  server = await startTestServer();
});
afterEach(async () => {
  await server.close();
});

const notAuthorized = (m: ReceivedMessage) =>
  m.type === 'sessionClosed' && m.payload?.reason === 'NOT_AUTHORIZED';

describe('the U6 venue check on C3', () => {
  it('is registered once: a second venue authorizer is refused with DUPLICATE_ROLE', () => {
    const again = server.composed.u1.channel.registerChannelAuthorizer({
      role: 'venue',
      authorize: async () => ({ ok: true, value: { role: 'venue', guestId: null } }),
    });
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.error.code).toBe('DUPLICATE_ROLE');
  });

  it('lets an admin cookie in on /admin/ws/garden as role venue with no guest id', async () => {
    const { cookie } = await adminCookie(server);
    const venue = await connectVenue(server, cookie);
    const ready = await venue.waitFor(isType('sessionReady'));
    expect(ready.payload?.self).toEqual({ role: 'venue', guestId: null });
    await venue.close();
  });

  it('refuses a guest cookie on /admin/ws/garden (NOT_AUTHORIZED)', async () => {
    const guest = await registerGuest(server, '수아');
    const client = connectSocket(server.venueWsUrl, { cookie: guest.cookie });
    await client.waitFor(notAuthorized);
    await client.closed;
    expect(client.messages.some(isType('sessionReady'))).toBe(false);
  });

  it('refuses a connection with no cookie on /admin/ws/garden (NOT_AUTHORIZED)', async () => {
    const client = connectSocket(server.venueWsUrl, { cookie: null });
    await client.waitFor(notAuthorized);
    await client.closed;
  });

  it('does not let an admin cookie in as a guest on /ws/garden', async () => {
    const { cookie } = await adminCookie(server);
    const client = connectSocket(server.wsUrl, { cookie });
    await client.waitFor(notAuthorized);
    await client.closed;
  });
});
