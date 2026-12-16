// Two guests and the venue screen on the garden channel while the Festival is started,
// ended and undone (BR2.1, BR3.2, AC6.1.2, team.md realtime tests): all three get every
// gardenStateChanged, the venue is not counted as a guest, and the guests keep seeing each
// other move the whole time.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  changeMode,
  festivalOn,
  registerGuest,
  startTestServer,
  undoMode,
  type TestGuest,
  type TestServer,
} from '../support/test-server';
import {
  connectGuest,
  connectVenue,
  isMode,
  type GardenTestClient,
  type ReceivedMessage,
} from '../support/ws-client';

let server: TestServer;
beforeEach(async () => {
  server = await startTestServer();
});
afterEach(async () => {
  await server.close();
});

const movedBy = (guest: TestGuest) => (m: ReceivedMessage) =>
  m.type === 'presenceMoved' && m.payload?.guestId === guest.guestId;
const modeChanges = (client: GardenTestClient) =>
  client.messages.filter((m) => m.type === 'gardenStateChanged').map((m) => m.payload?.mode);

describe('Festival broadcast on the garden channel', () => {
  it('start, end and undo reach both guests and the venue, in order', async () => {
    const { cookie } = await adminCookie(server);
    const a = await registerGuest(server, '수아');
    const b = await registerGuest(server, '민준');
    const clients = [
      await connectGuest(server, a.cookie),
      await connectGuest(server, b.cookie),
      await connectVenue(server, cookie),
    ];

    await festivalOn(server, cookie);
    await Promise.all(clients.map((c) => c.waitFor(isMode('festival'))));
    // Past the start's undo minute, so this is a real end (U3 BR2.3), which can be undone.
    server.clock.advance(61_000);
    await changeMode(server, cookie, 'normal');
    await Promise.all(clients.map((c) => c.waitFor(isMode('normal'))));
    const undone = await undoMode(server, cookie);
    expect(undone.status).toBe(200);
    await Promise.all(
      clients.map((c) => c.waitFor((m) => isMode('festival')(m) && modeChanges(c).length >= 3)),
    );
    for (const c of clients) expect(modeChanges(c)).toEqual(['festival', 'normal', 'festival']);
    await Promise.all(clients.map((c) => c.close()));
  });

  it('the venue screen is not counted in the garden and gets no presenceJoined for itself', async () => {
    const { cookie } = await adminCookie(server);
    const venue = await connectVenue(server, cookie);
    const a = await registerGuest(server, '수아');
    const guest = await connectGuest(server, a.cookie);
    const ready = guest.messages.find((m) => m.type === 'sessionReady');
    const snapshot = ready?.payload?.snapshot as { count: number } | undefined;
    expect(snapshot?.count).toBe(1);
    const presence = await server.composed.u1.presence.getPresenceSnapshot();
    expect(presence.ok && presence.value.count).toBe(1);
    await venue.waitFor((m) => m.type === 'presenceJoined' && m.payload?.guestId === a.guestId);
    expect(
      guest.messages.some((m) => m.type === 'presenceJoined' && m.payload?.guestId === null),
    ).toBe(false);
    await guest.close();
    await venue.close();
  });

  it("the two guests keep receiving each other's moves before and during the Festival", async () => {
    const { cookie } = await adminCookie(server);
    const a = await registerGuest(server, '수아');
    const b = await registerGuest(server, '민준');
    const ca = await connectGuest(server, a.cookie);
    const cb = await connectGuest(server, b.cookie);
    const venue = await connectVenue(server, cookie);

    ca.send({ type: 'presenceMove', payload: { x: 560, y: 500 } });
    await cb.waitFor(movedBy(a));
    await festivalOn(server, cookie);
    await cb.waitFor(isMode('festival'));
    server.clock.advance(1_000);
    cb.send({ type: 'presenceMove', payload: { x: 560, y: 520 } });
    await ca.waitFor(movedBy(b));
    await venue.waitFor(movedBy(b));
    await Promise.all([ca.close(), cb.close(), venue.close()]);
  });
});
