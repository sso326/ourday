// C7 deletion step records.flowers-messages (owner U4, order 40, BR6.1, BR6.2).
// Written before the U4 implementation (plan Step 10, Testing Contract custom ordering).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DELETION_STEP_ORDER } from '@contracts/guest-deletion';
import {
  plantFlower,
  readFlowers,
  registerGuest,
  startTestServer,
  valueOf,
  type GuestFlowers,
  type TestServer,
} from '../support/test-server';

describe('C7 records.flowers-messages', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  const step = () => server.composed.u4.deletionStep;
  const rowCount = async (guestId: string) => {
    const r = await server.db.query<{ n: number }>(
      `SELECT (SELECT count(*) FROM flower WHERE guest_id = $1)
            + (SELECT count(*) FROM flower_message m JOIN flower f USING (flower_id) WHERE f.guest_id = $1) AS n`,
      [guestId],
    );
    return Number(r.rows[0]?.n);
  };

  it('is registered with U3 under its id and the order fixed in the contract', () => {
    expect(step().id).toBe('records.flowers-messages');
    expect(step().order).toBe(DELETION_STEP_ORDER['records.flowers-messages']);
    expect(server.composed.u3.registeredDeletionStepIds()).toEqual([
      'identity.revoke-access',
      'records.flowers-messages',
      'identity.delete',
    ]);
    const logged = server.logger.lines.find((l) => l.obj.event === 'deletion.steps_registered');
    expect(logged?.obj.steps).toContain('records.flowers-messages');
  });

  it('deleteOne removes that guest flower and message, and reports what it removed', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    await plantFlower(server, minji, { spotId: 't17-10', message: '축하해요' });
    await plantFlower(server, junho, { spotId: 't16-10' });

    expect(await step().deleteOne(minji.guestId)).toEqual({ ok: true, value: { removed: 2 } });
    expect(await rowCount(minji.guestId)).toBe(0);
    expect(await rowCount(junho.guestId)).toBe(1);
    const seen = valueOf<GuestFlowers>(await readFlowers(server, junho));
    expect(seen.flowers.map((f) => f.spotId)).toEqual(['t16-10']);
  });

  it('gives the same result when run again: removed 0 (idempotent)', async () => {
    const minji = await registerGuest(server, '민지');
    await plantFlower(server, minji, { spotId: 't17-10' });
    expect(await step().deleteOne(minji.guestId)).toEqual({ ok: true, value: { removed: 1 } });
    expect(await step().deleteOne(minji.guestId)).toEqual({ ok: true, value: { removed: 0 } });
    expect(await step().deleteOne('never-planted')).toEqual({ ok: true, value: { removed: 0 } });
  });

  it('deleteAll removes every flower and message (BR6.2), and again gives removed 0', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    await plantFlower(server, minji, { spotId: 't17-10', message: '하나' });
    await plantFlower(server, junho, { spotId: 't16-10', message: '둘' });
    expect(await step().deleteAll()).toEqual({ ok: true, value: { removed: 4 } });
    expect(await step().deleteAll()).toEqual({ ok: true, value: { removed: 0 } });
    expect(await server.composed.u4.recordsRead.countFlowers()).toEqual({
      ok: true,
      value: { planted: 0, spots: 360 },
    });
  });

  it('frees the spot: another guest can plant where the deleted guest flower was', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    await plantFlower(server, minji, { spotId: 't17-10' });
    await step().deleteOne(minji.guestId);
    const again = await plantFlower(server, junho, { spotId: 't17-10' });
    expect(again.status).toBe(200);
    expect(valueOf<{ alreadyPlanted: boolean }>(again).alreadyPlanted).toBe(false);
  });
});
