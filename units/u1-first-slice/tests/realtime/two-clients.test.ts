// Two real `ws` clients against the real server (team.md Testing Posture: realtime test).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerGuest, startTestServer, type TestServer } from '../support/test-server';
import {
  connectGarden,
  isType,
  type GardenTestClient,
  type ReceivedMessage,
} from '../support/ws-client';

const ENTRY = { x: 560, y: 528 };

function guestIdOf(json: unknown): string {
  return (json as { guest: { guestId: string } }).guest.guestId;
}

const about =
  (type: string, guestId: string) =>
  (m: ReceivedMessage): boolean =>
    m.type === type && (m.payload as { guestId?: string } | undefined)?.guestId === guestId;

async function join(server: TestServer, cookie: string | null): Promise<GardenTestClient> {
  const client = connectGarden(server, { cookie });
  await client.waitFor(isType('sessionReady'));
  return client;
}

describe('two clients in one garden', () => {
  let server: TestServer;
  let a: { id: string; cookie: string | null };
  let b: { id: string; cookie: string | null };

  beforeEach(async () => {
    server = await startTestServer();
    const ra = await registerGuest(server, { nickname: '민지' });
    const rb = await registerGuest(server, { nickname: '하늘' });
    a = { id: guestIdOf(ra.json), cookie: ra.cookie };
    b = { id: guestIdOf(rb.json), cookie: rb.cookie };
  });
  afterEach(async () => {
    await server.close();
  });

  it('a move from one side reaches the other with its profile already known from presenceJoined', async () => {
    const clientA = await join(server, a.cookie);
    const clientB = await join(server, b.cookie);
    const joined = await clientA.waitFor(about('presenceJoined', b.id));
    expect(joined.payload).toMatchObject({ nickname: '하늘', position: ENTRY });

    clientB.send({ type: 'presenceMove', payload: { x: 560, y: 520 } });
    const moved = await clientA.waitFor(about('presenceMoved', b.id));
    expect(moved.payload).toEqual({ guestId: b.id, position: { x: 560, y: 520 } });
    await Promise.all([clientA.close(), clientB.close()]);
  });

  it('two tabs of one guest still show one avatar', async () => {
    const watcher = await join(server, b.cookie);
    const tab1 = await join(server, a.cookie);
    const tab2 = await join(server, a.cookie);
    await tab1.closed;

    const snapshot = server.module.presence.getPresenceSnapshot();
    expect(snapshot.ok && snapshot.value.count).toBe(2);
    expect(watcher.messages.filter(about('presenceJoined', a.id))).toHaveLength(1);
    await Promise.all([tab2.close(), watcher.close()]);
  });

  it('a late guest gets everyone where they are now', async () => {
    const clientA = await join(server, a.cookie);
    clientA.send({ type: 'presenceMove', payload: { x: 560, y: 512 } });
    await expect
      .poll(() => {
        const s = server.module.presence.getPresenceSnapshot();
        return s.ok ? s.value.guests.find((g) => g.guestId === a.id)?.position.y : undefined;
      })
      .toBe(512);

    const late = await join(server, b.cookie);
    const ready = late.messages.find(isType('sessionReady'));
    const payload = ready?.payload as {
      self: { role: string; guestId: string };
      snapshot: { count: number; guests: Array<{ guestId: string; position: unknown }> };
      gardenState: { mode: string } | null;
    };
    expect(payload.self).toEqual({ role: 'guest', guestId: b.id });
    expect(payload.snapshot.count).toBe(2);
    expect(payload.snapshot.guests.find((g) => g.guestId === a.id)?.position).toEqual({
      x: 560,
      y: 512,
    });
    expect(payload.gardenState?.mode).toBe('normal');
    await Promise.all([clientA.close(), late.close()]);
  });

  it('closing a connection sends presenceLeft to the other', async () => {
    const clientA = await join(server, a.cookie);
    const clientB = await join(server, b.cookie);
    await clientB.close();
    expect((await clientA.waitFor(about('presenceLeft', b.id))).payload).toEqual({ guestId: b.id });
    await clientA.close();
  });

  it('after a drop and reconnect the guest starts again at the arch as the same guest (reconnect failure case)', async () => {
    const clientA = await join(server, a.cookie);
    const watcher = await join(server, b.cookie);
    clientA.send({ type: 'presenceMove', payload: { x: 560, y: 512 } });
    await watcher.waitFor(about('presenceMoved', a.id));

    await clientA.close();
    await watcher.waitFor(about('presenceLeft', a.id));

    // The watcher joined after A, so this presenceJoined can only be the rejoin.
    expect(watcher.messages.filter(about('presenceJoined', a.id))).toEqual([]);
    const again = await join(server, a.cookie);
    const rejoined = await watcher.waitFor(about('presenceJoined', a.id));
    expect(rejoined.payload).toMatchObject({ guestId: a.id, nickname: '민지', position: ENTRY });
    await Promise.all([again.close(), watcher.close()]);
  });
});
