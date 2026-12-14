// AC3.3.2, AC3.3.4: a guest whose connection dropped comes back with the same
// nickname, and other guests never see two avatars for one guest (real composed server).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { connectGarden, isClosedWith, isType, type GardenTestClient } from '../support/ws-client';
import { registerGuest, startTestServer, type TestGuest, type TestServer } from '../support/test-server';

describe('reconnecting guest', () => {
  let server: TestServer;
  let minji: TestGuest;
  let junho: TestGuest;
  let watcher: GardenTestClient;
  const clients: GardenTestClient[] = [];

  beforeEach(async () => {
    server = await startTestServer();
    [minji, junho] = await Promise.all([
      registerGuest(server, '다시민지'),
      registerGuest(server, '보는준호'),
    ]);
    watcher = connectGarden(server, { cookie: junho.cookie });
    clients.push(watcher);
    await watcher.waitFor(isType('sessionReady'));
  });
  afterEach(async () => {
    await Promise.all(clients.splice(0).map((c) => c.close()));
    await server.close();
  });

  const open = (cookie: string) => {
    const client = connectGarden(server, { cookie });
    clients.push(client);
    return client;
  };

  it('after a drop the guest reappears for others under the same nickname, once', async () => {
    const first = open(minji.cookie);
    await first.waitFor(isType('sessionReady'));
    await watcher.waitFor((m) => m.type === 'presenceJoined' && m.payload?.guestId === minji.guestId);

    await first.close();
    await watcher.waitFor((m) => m.type === 'presenceLeft' && m.payload?.guestId === minji.guestId);

    const leftIndex = watcher.messages.findIndex(
      (m) => m.type === 'presenceLeft' && m.payload?.guestId === minji.guestId,
    );
    const again = open(minji.cookie);
    const ready = await again.waitFor(isType('sessionReady'));
    expect(ready.payload).toMatchObject({ self: { guestId: minji.guestId } });
    await again.collect(() => false, 200);
    const rejoins = watcher.messages
      .slice(leftIndex + 1)
      .filter((m) => m.type === 'presenceJoined' && m.payload?.guestId === minji.guestId);
    expect(rejoins).toHaveLength(1);
    expect(rejoins[0]?.payload).toMatchObject({ nickname: '다시민지' });

    const snapshot = server.composed.u1.presence.getPresenceSnapshot();
    if (!snapshot.ok) throw new Error('snapshot failed');
    expect(snapshot.value.guests.filter((g) => g.guestId === minji.guestId)).toHaveLength(1);
    expect(snapshot.value.count).toBe(2);
  });

  it('reconnecting before the server noticed the drop still leaves one avatar', async () => {
    const stale = open(minji.cookie);
    await stale.waitFor(isType('sessionReady'));
    await watcher.waitFor((m) => m.type === 'presenceJoined' && m.payload?.guestId === minji.guestId);
    const joinsBefore = watcher.messages.filter(
      (m) => m.type === 'presenceJoined' && m.payload?.guestId === minji.guestId,
    ).length;

    const fresh = open(minji.cookie);
    await fresh.waitFor(isType('sessionReady'));
    await stale.waitFor(isClosedWith('OPENED_ELSEWHERE'));
    await watcher.collect(() => true, 200);

    const joinsAfter = watcher.messages.filter(
      (m) => m.type === 'presenceJoined' && m.payload?.guestId === minji.guestId,
    ).length;
    expect(joinsAfter).toBe(joinsBefore);
    const snapshot = server.composed.u1.presence.getPresenceSnapshot();
    if (!snapshot.ok) throw new Error('snapshot failed');
    expect(snapshot.value.guests.filter((g) => g.guestId === minji.guestId)).toHaveLength(1);
  });
});
