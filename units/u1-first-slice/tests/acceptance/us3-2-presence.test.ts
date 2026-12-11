// US3.2 See other guests move (two real clients over the garden channel).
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

describe('US3.2 다른 하객이 움직이는 모습 보기', () => {
  let server: TestServer;
  let guestA: { id: string; cookie: string | null };
  let guestB: { id: string; cookie: string | null };

  beforeEach(async () => {
    server = await startTestServer();
    const a = await registerGuest(server, { nickname: '민지' });
    const b = await registerGuest(server, { nickname: '하늘' });
    guestA = { id: guestIdOf(a.json), cookie: a.cookie };
    guestB = { id: guestIdOf(b.json), cookie: b.cookie };
  });
  afterEach(async () => {
    await server.close();
  });

  it('AC3.2.1 Given 같은 정원의 두 기기 When 한쪽 아바타를 움직이면 Then 다른 쪽에 2초 안에 닿는다', async () => {
    const a = await join(server, guestA.cookie);
    const b = await join(server, guestB.cookie);

    a.send({ type: 'presenceMove', payload: { x: 560, y: 500 } });
    const moved = await b.waitFor(about('presenceMoved', guestA.id), 2_000);

    expect(moved.payload).toEqual({ guestId: guestA.id, position: { x: 560, y: 500 } });
    expect(typeof moved.seq).toBe('number');
    // The sender does not get its own move echoed back.
    expect(await a.collect(about('presenceMoved', guestA.id), 200)).toEqual([]);
    await Promise.all([a.close(), b.close()]);
  });

  it('AC3.2.2 Given 한 기기에서 정원을 닫으면 Then 다른 기기에 presenceLeft가 간다', async () => {
    const a = await join(server, guestA.cookie);
    const b = await join(server, guestB.cookie);

    await a.close();
    const left = await b.waitFor(about('presenceLeft', guestA.id));

    expect(left.payload).toEqual({ guestId: guestA.id });
    await b.close();
  });

  it('AC3.2.2 Given 신호가 조용히 끊긴 기기 When 25초 동안 아무것도 오지 않으면 Then 정리되고 presenceLeft가 간다', async () => {
    const silent = await join(server, guestA.cookie);
    const b = await join(server, guestB.cookie);

    server.clock.advance(15_000);
    // b stays alive: its move reaches the silent client, which proves the server processed it.
    b.send({ type: 'presenceMove', payload: { x: 560, y: 520 } });
    await silent.waitFor(about('presenceMoved', guestB.id));
    server.clock.advance(11_000);
    server.module.hub.sweep();

    await b.waitFor(about('presenceLeft', guestA.id));
    await silent.closed;
    expect(b.isOpen()).toBe(true);
    await b.close();
  });

  it('AC3.2.3 Given 같은 하객이 탭 두 개로 들어오면 Then 아바타는 하나만 보이고 나중 탭의 위치가 보인다', async () => {
    const b = await join(server, guestB.cookie);
    const tab1 = await join(server, guestA.cookie);
    tab1.send({ type: 'presenceMove', payload: { x: 560, y: 500 } });
    await b.waitFor(about('presenceMoved', guestA.id));

    const tab2 = await join(server, guestA.cookie);
    const closedNotice = await tab1.waitFor(isType('sessionClosed'));
    expect(closedNotice.payload).toEqual({ reason: 'OPENED_ELSEWHERE' });
    await tab1.closed;

    const movedToEntry = await b.waitFor(
      (m) => about('presenceMoved', guestA.id)(m) && JSON.stringify(m.payload).includes('"y":528'),
    );
    expect(movedToEntry.payload).toEqual({ guestId: guestA.id, position: ENTRY });
    expect(b.messages.filter(about('presenceJoined', guestA.id))).toHaveLength(1);
    expect(b.messages.filter(about('presenceLeft', guestA.id))).toHaveLength(0);
    await Promise.all([tab2.close(), b.close()]);
  });

  it('AC3.2.4 Given 나중에 들어온 하객 When 정원에 들어가면 Then 이미 있던 하객의 지금 위치를 받는다', async () => {
    const a = await join(server, guestA.cookie);
    a.send({ type: 'presenceMove', payload: { x: 560, y: 500 } });
    // Wait until the server accepted the move (snapshot reflects it).
    await expect
      .poll(() => {
        const snapshot = server.module.presence.getPresenceSnapshot();
        return snapshot.ok ? snapshot.value.guests[0]?.position.y : undefined;
      })
      .toBe(500);

    const b = await join(server, guestB.cookie);
    const ready = b.messages.find(isType('sessionReady'));
    const guests = (
      ready?.payload as {
        snapshot: { guests: Array<{ guestId: string; nickname: string; position: unknown }> };
      }
    ).snapshot.guests;

    expect(guests.find((g) => g.guestId === guestA.id)).toMatchObject({
      nickname: '민지',
      position: { x: 560, y: 500 },
    });
    await Promise.all([a.close(), b.close()]);
  });
});
