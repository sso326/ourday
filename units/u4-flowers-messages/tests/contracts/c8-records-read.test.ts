// C8 visible flowers and messages (owner U4): list shape with hidden text as null,
// per-guest record counts with hidden messages included, flower count (BR4.4, BR5.2, BR5.3).
// Written before the U4 implementation (plan Step 10, Testing Contract custom ordering).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FLOWER_SPOT_COUNT, visibleFlowerSchema } from '@contracts/garden-records-read';
import {
  adminCookie,
  call,
  plantFlower,
  registerGuest,
  startTestServer,
  valueOf,
  type FlowerView,
  type TestServer,
} from '../support/test-server';

describe('C8 GardenRecordsReader', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  const reader = () => server.composed.u4.recordsRead;

  it('lists every flower in the C8 shape, with the message text when it is visible', async () => {
    const minji = await registerGuest(server, '민지');
    const planted = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, minji, { spotId: 't17-10', message: '결혼 축하해요!' }),
    ).flower;
    const listed = await reader().listVisibleFlowers();
    expect(listed.ok).toBe(true);
    if (!listed.ok) return;
    expect(listed.value).toHaveLength(1);
    const [flower] = listed.value;
    expect(visibleFlowerSchema.strict().parse(flower)).toEqual({
      flowerId: planted.flowerId,
      spotId: 't17-10',
      tileX: 17,
      tileY: 10,
      nickname: '민지',
      plantedAt: '2027-01-05T03:00:00.000Z',
      message: { messageId: planted.message?.messageId, text: '결혼 축하해요!' },
    });
  });

  it('lists a hidden message as null, and a flower without a message as null too (BR4.4)', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    const hidden = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, minji, { spotId: 't17-10', message: '숨길 글' }),
    ).flower;
    await plantFlower(server, junho, { spotId: 't16-10' });
    const { cookie } = await adminCookie(server);
    const hide = await call(
      server,
      'POST',
      `/admin/api/messages/${hidden.message?.messageId}/hide`,
      { cookie },
    );
    expect(hide.status).toBe(200);

    const listed = await reader().listVisibleFlowers();
    if (!listed.ok) throw new Error('list failed');
    expect(listed.value.map((f) => [f.nickname, f.message])).toEqual(
      expect.arrayContaining([
        ['민지', null],
        ['준호', null],
      ]),
    );
    expect(JSON.stringify(listed.value)).not.toContain('숨길 글');
  });

  it('counts flowers plus messages per guest, hidden messages included, and 0 for others (BR5.2)', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    const flower = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, minji, { spotId: 't17-10', message: '안녕' }),
    ).flower;
    await plantFlower(server, junho, { spotId: 't16-10' });
    const { cookie } = await adminCookie(server);
    await call(server, 'POST', `/admin/api/messages/${flower.message?.messageId}/hide`, { cookie });

    const counted = await reader().countRecordsByGuest([minji.guestId, junho.guestId, 'nobody']);
    expect(counted).toEqual({
      ok: true,
      value: { [minji.guestId]: 2, [junho.guestId]: 1, nobody: 0 },
    });
  });

  it('counts planted flowers against the 360 spots (BR5.3)', async () => {
    expect(await reader().countFlowers()).toEqual({
      ok: true,
      value: { planted: 0, spots: FLOWER_SPOT_COUNT },
    });
    const minji = await registerGuest(server, '민지');
    await plantFlower(server, minji, { spotId: 't17-10' });
    expect(await reader().countFlowers()).toEqual({
      ok: true,
      value: { planted: 1, spots: 360 },
    });
  });

  it('answers an empty list and zero counts on an empty garden, never throwing', async () => {
    expect(await reader().listVisibleFlowers()).toEqual({ ok: true, value: [] });
    expect(await reader().countRecordsByGuest([])).toEqual({ ok: true, value: {} });
  });
});
