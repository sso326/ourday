// US3.5 Strange moves do not spread to other guests.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerGuest, startTestServer, type TestServer } from '../support/test-server';
import {
  connectGarden,
  isType,
  type GardenTestClient,
  type ReceivedMessage,
} from '../support/ws-client';

function guestIdOf(json: unknown): string {
  return (json as { guest: { guestId: string } }).guest.guestId;
}

describe('US3.5 이상한 움직임이 퍼지지 않게 하기', () => {
  let server: TestServer;
  let mover: GardenTestClient;
  let watcher: GardenTestClient;
  let moverId: string;
  const movesOfMover = (m: ReceivedMessage) =>
    m.type === 'presenceMoved' && (m.payload as { guestId: string }).guestId === moverId;

  beforeEach(async () => {
    server = await startTestServer();
    const a = await registerGuest(server, { nickname: '민지' });
    const b = await registerGuest(server, { nickname: '하늘' });
    moverId = guestIdOf(a.json);
    mover = connectGarden(server, { cookie: a.cookie });
    await mover.waitFor(isType('sessionReady'));
    watcher = connectGarden(server, { cookie: b.cookie });
    await watcher.waitFor(isType('sessionReady'));
  });
  afterEach(async () => {
    await Promise.all([mover.close(), watcher.close()]);
    await server.close();
  });

  it('AC3.5.1 Given 정원 밖 좌표·막힌 칸·순간이동 When 서버가 받으면 Then 다른 하객 화면에 반영하지 않는다', async () => {
    mover.send({ type: 'presenceMove', payload: { x: 5000, y: 10 } }); // outside the world
    mover.send({ type: 'presenceMove', payload: { x: 559.5, y: 520 } }); // not an integer
    mover.send({ type: 'presenceMove', payload: { x: 540, y: 528 } }); // arch pillar tile (16,16)
    mover.send({ type: 'presenceMove', payload: { x: 560, y: 300 } }); // 228 px jump at once
    mover.sendRaw('not json');
    mover.send({ type: 'presenceMove', payload: { x: 560, y: 520 } }); // the only valid one

    await watcher.waitFor(movesOfMover);
    const received = await watcher.collect(movesOfMover, 300);
    const all = [...watcher.messages.filter(movesOfMover)];

    expect(received).toEqual([]);
    expect(all).toHaveLength(1);
    expect(all[0]?.payload).toEqual({ guestId: moverId, position: { x: 560, y: 520 } });
  });

  it('AC3.5.2 Given 정해진 횟수보다 자주 보내면 Then 1초에 10번을 넘는 움직임은 반영하지 않는다', async () => {
    for (let i = 1; i <= 15; i += 1) {
      mover.send({ type: 'presenceMove', payload: { x: 560, y: 528 - i * 2 } });
    }
    await watcher.waitFor(movesOfMover);
    await watcher.collect(movesOfMover, 400);

    const ys = watcher.messages
      .filter(movesOfMover)
      .map((m) => (m.payload as { position: { y: number } }).position.y);
    expect(ys).toHaveLength(10);
    expect(ys[9]).toBe(508);
  });

  it('AC3.5.3 Given 제한에 걸린 하객 When 정상 속도로 다시 움직이면 Then 다시 반영된다', async () => {
    for (let i = 1; i <= 12; i += 1) {
      mover.send({ type: 'presenceMove', payload: { x: 560, y: 528 - i * 2 } });
    }
    await watcher.collect(movesOfMover, 400);
    expect(watcher.messages.filter(movesOfMover)).toHaveLength(10);

    server.clock.advance(1_000);
    mover.send({ type: 'presenceMove', payload: { x: 560, y: 490 } });
    const again = await watcher.waitFor(
      (m) => movesOfMover(m) && (m.payload as { position: { y: number } }).position.y === 490,
    );

    expect(again.payload).toEqual({ guestId: moverId, position: { x: 560, y: 490 } });
  });
});
