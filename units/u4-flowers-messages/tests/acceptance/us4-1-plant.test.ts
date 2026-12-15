// US4.1 꽃 심기 (FR5.1, FR5.4). Written before the implementation (plan Step 11).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FLOWER_SPOT_COUNT } from '@contracts/garden-records-read';
import { nearestEmptySpots, SHOWN_EMPTY_SPOTS } from '../../domain/flower-spots';
import { allSpots } from '../support/seed';
import {
  errorCodeOf,
  plantFlower,
  readFlowers,
  registerGuest,
  startTestServer,
  valueOf,
  type FlowerView,
  type GuestFlowers,
  type TestServer,
} from '../support/test-server';
import { connectReady, isType } from '../support/ws-client';

interface PlantAnswer {
  flower: FlowerView;
  alreadyPlanted: boolean;
}

describe('US4.1 plant a flower', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  it('AC4.1.1 Given flowers in the garden, When a guest starts planting, Then the 24 nearest empty spots are offered', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    await plantFlower(server, minji, { spotId: 't17-10' });

    const read = valueOf<GuestFlowers>(await readFlowers(server, junho));
    const taken = new Set(read.flowers.map((f) => f.spotId));
    const offered = nearestEmptySpots(allSpots(), taken);
    expect(offered).toHaveLength(SHOWN_EMPTY_SPOTS);
    expect(offered.map((s) => s.spotId)).not.toContain('t17-10');
    expect(offered[0]?.spotId).toBe('t16-10');
    expect(offered.map((s) => s.fillOrder)).toEqual(
      [...offered.map((s) => s.fillOrder)].sort((a, b) => a - b),
    );
  });

  it('AC4.1.2 Given another guest in the garden, When a guest plants, Then the other guest sees it within 2 seconds', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    const watcher = await connectReady(server, junho.cookie);
    try {
      const started = Date.now();
      expect((await plantFlower(server, minji, { spotId: 't17-10' })).status).toBe(200);
      const message = await watcher.waitFor(isType('flowerPlanted'), 2_000);
      expect(Date.now() - started).toBeLessThan(2_000);
      expect(message.payload).toMatchObject({ spotId: 't17-10', nickname: '민지' });
    } finally {
      await watcher.close();
    }
  });

  it('AC4.1.3 Given a guest planted already, When they plant again, Then no new flower is made and the first one comes back', async () => {
    const minji = await registerGuest(server, '민지');
    const watcher = await connectReady(server, (await registerGuest(server, '수아')).cookie);
    try {
      const first = valueOf<PlantAnswer>(await plantFlower(server, minji, { spotId: 't17-10' }));
      expect(first.alreadyPlanted).toBe(false);
      await watcher.waitFor(isType('flowerPlanted'));

      const second = valueOf<PlantAnswer>(
        await plantFlower(server, minji, { spotId: 't16-10', message: '두 번째' }),
      );
      expect(second).toEqual({ flower: first.flower, alreadyPlanted: true });
      const extra = await watcher.collect(isType('flowerPlanted'), 300);
      expect(extra).toEqual([]);
      const read = valueOf<GuestFlowers>(await readFlowers(server, minji));
      expect(read.flowers).toHaveLength(1);
      expect(read.myFlowerId).toBe(first.flower.flowerId);
    } finally {
      await watcher.close();
    }
  });

  it('AC4.1.4 Given the shared map, Then the garden has 360 flower spots and a spot outside them is refused', async () => {
    expect(allSpots()).toHaveLength(FLOWER_SPOT_COUNT);
    const minji = await registerGuest(server, '민지');
    // t33-15 is the 361st candidate: same distance as t1-15 but on the right, so outside.
    const outside = await plantFlower(server, minji, { spotId: 't33-15' });
    expect(errorCodeOf(outside)).toBe('SPOT_NOT_FOUND');
    const covered = await plantFlower(server, minji, { spotId: 't17-8' });
    expect(errorCodeOf(covered)).toBe('SPOT_NOT_FOUND');
    expect(valueOf<GuestFlowers>(await readFlowers(server, minji)).flowers).toEqual([]);
  });
});
