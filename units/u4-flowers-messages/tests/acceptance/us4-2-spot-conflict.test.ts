// US4.2 같은 자리 충돌 (FR5.2). Written before the implementation (plan Step 11).
import { describe, expect, it } from 'vitest';
import { seedFlowers } from '../support/seed';
import { createTestDatabase } from '../support/test-db';
import {
  errorCodeOf,
  plantFlower,
  readFlowers,
  registerGuest,
  startTestServer,
  valueOf,
  type GuestFlowers,
} from '../support/test-server';

describe('US4.2 two guests choose the same spot', () => {
  it('AC4.2.1 Given two guests, When both plant on the same spot at once, Then exactly one succeeds and the other gets SPOT_TAKEN', async () => {
    const server = await startTestServer();
    try {
      const minji = await registerGuest(server, '민지');
      const junho = await registerGuest(server, '준호');
      const answers = await Promise.all([
        plantFlower(server, minji, { spotId: 't17-10', message: '민지 글' }),
        plantFlower(server, junho, { spotId: 't17-10', message: '준호 글' }),
      ]);
      const codes = answers.map((a) => (a.status === 200 ? 'OK' : errorCodeOf(a))).sort();
      expect(codes).toEqual(['OK', 'SPOT_TAKEN']);
      const read = valueOf<GuestFlowers>(await readFlowers(server, minji));
      expect(read.flowers).toHaveLength(1);
      // The loser's message was not saved either (one transaction, BR2.6).
      const winner = read.flowers[0]?.nickname;
      expect(read.flowers[0]?.message?.text).toBe(winner === '민지' ? '민지 글' : '준호 글');
      const messages = await server.db.query<{ n: number }>(
        'SELECT count(*)::int AS n FROM flower_message',
      );
      expect(messages.rows[0]?.n).toBe(1);
    } finally {
      await server.close();
    }
  });

  it('AC4.2.2 Given SPOT_TAKEN, When the guest picks another empty spot, Then the flower is planted there', async () => {
    const server = await startTestServer();
    try {
      const minji = await registerGuest(server, '민지');
      const junho = await registerGuest(server, '준호');
      await plantFlower(server, minji, { spotId: 't17-10' });
      const taken = await plantFlower(server, junho, { spotId: 't17-10', message: '축하해요' });
      expect(errorCodeOf(taken)).toBe('SPOT_TAKEN');
      expect(taken.status).toBe(409);
      const again = await plantFlower(server, junho, { spotId: 't16-10', message: '축하해요' });
      expect(again.status).toBe(200);
      expect(valueOf<{ flower: { spotId: string } }>(again).flower.spotId).toBe('t16-10');
    } finally {
      await server.close();
    }
  });

  it('AC4.2.3 Given 360 flowers, When a guest without a flower plants, Then FLOWERS_FULL', async () => {
    const db = await createTestDatabase();
    await seedFlowers(db, 360);
    const server = await startTestServer({ db });
    try {
      const minji = await registerGuest(server, '민지');
      const full = await plantFlower(server, minji, { spotId: 't17-10' });
      expect(errorCodeOf(full)).toBe('FLOWERS_FULL');
      expect(server.logger.events()).toContain('flowers.full');
      expect(await server.composed.u4.recordsRead.countFlowers()).toEqual({
        ok: true,
        value: { planted: 360, spots: 360 },
      });
    } finally {
      await server.close();
      await db.close();
    }
  });
});
