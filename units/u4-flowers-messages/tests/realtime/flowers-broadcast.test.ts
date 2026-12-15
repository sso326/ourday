// Two guests on the garden channel (team.md: realtime tests between two clients).
// A plant reaches the other guest within 2 s (AC4.1.2); message edits, hides and shows
// go out as messageUpdated, messageHidden (no text) and messageShown (BR3.6, BR4.2,
// BR4.3); a same-spot race publishes one flower (BR2.4); and after a drop and a
// reconnect the flower read brings back what was missed, without a deleted guest's
// flower (C3 catch-up rule, BR5.1, [Q2] B).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  call,
  deleteGuest,
  errorCodeOf,
  plantFlower,
  readFlowers,
  registerGuest,
  startTestServer,
  valueOf,
  writeMessage,
  type FlowerView,
  type GuestFlowers,
  type TestGuest,
  type TestServer,
} from '../support/test-server';
import { connectReady, isType, type GardenTestClient } from '../support/ws-client';

describe('flowers on the garden channel', () => {
  let server: TestServer;
  let minji: TestGuest;
  let junho: TestGuest;
  let minjiClient: GardenTestClient;
  let junhoClient: GardenTestClient;

  beforeEach(async () => {
    server = await startTestServer();
    minji = await registerGuest(server, '민지');
    junho = await registerGuest(server, '준호');
    minjiClient = await connectReady(server, minji.cookie);
    junhoClient = await connectReady(server, junho.cookie);
  });
  afterEach(async () => {
    await minjiClient.close();
    await junhoClient.close();
    await server.close();
  });

  it('sends a plant to the other connected guest within 2 seconds, with the message', async () => {
    const started = Date.now();
    const planted = await plantFlower(server, minji, { spotId: 't17-10', message: '축하해요 🌷' });
    expect(planted.status).toBe(200);
    const received = await junhoClient.waitFor(isType('flowerPlanted'), 2_000);
    expect(Date.now() - started).toBeLessThan(2_000);
    const flower = valueOf<{ flower: FlowerView }>(planted).flower;
    expect(received.payload).toEqual({
      flowerId: flower.flowerId,
      spotId: 't17-10',
      tileX: 17,
      tileY: 10,
      guestId: minji.guestId,
      nickname: '민지',
      message: { messageId: flower.message?.messageId, text: '축하해요 🌷' },
    });
  });

  it('sends messageUpdated on an edit, messageHidden without text on a hide and messageShown on a show', async () => {
    const flower = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, minji, { spotId: 't17-10', message: '처음' }),
    ).flower;
    const messageId = flower.message?.messageId ?? '';
    await junhoClient.waitFor(isType('flowerPlanted'));

    expect((await writeMessage(server, minji, { text: '고친 글' })).status).toBe(200);
    const updated = await junhoClient.waitFor(isType('messageUpdated'));
    expect(updated.payload).toEqual({ messageId, flowerId: flower.flowerId, text: '고친 글' });

    const { cookie } = await adminCookie(server);
    expect(
      (await call(server, 'POST', `/admin/api/messages/${messageId}/hide`, { cookie })).status,
    ).toBe(200);
    const hidden = await junhoClient.waitFor(isType('messageHidden'));
    expect(hidden.payload).toEqual({ messageId, flowerId: flower.flowerId });
    expect(JSON.stringify(hidden)).not.toContain('고친 글');
    expect(JSON.stringify(minjiClient.messages.filter(isType('messageHidden')))).not.toContain(
      '고친 글',
    );

    expect(
      (await call(server, 'POST', `/admin/api/messages/${messageId}/show`, { cookie })).status,
    ).toBe(200);
    const shown = await junhoClient.waitFor(isType('messageShown'));
    expect(shown.payload).toEqual({ messageId, flowerId: flower.flowerId, text: '고친 글' });
  });

  it('publishes one flower when two guests take the same spot at the same moment', async () => {
    const [a, b] = await Promise.all([
      plantFlower(server, minji, { spotId: 't17-10' }),
      plantFlower(server, junho, { spotId: 't17-10' }),
    ]);
    const codes = [a, b].map((r) => (r.status === 200 ? 'OK' : errorCodeOf(r))).sort();
    expect(codes).toEqual(['OK', 'SPOT_TAKEN']);
    const sua = await registerGuest(server, '수아');
    const watcher = await connectReady(server, sua.cookie);
    try {
      await minjiClient.waitFor(isType('flowerPlanted'));
      const extra = await minjiClient.collect(isType('flowerPlanted'), 300);
      expect(extra).toEqual([]);
      expect(minjiClient.messages.filter(isType('flowerPlanted'))).toHaveLength(1);
      expect(valueOf<GuestFlowers>(await readFlowers(server, sua)).flowers).toHaveLength(1);
    } finally {
      await watcher.close();
    }
  });

  it("after a drop and a reconnect, the flower read brings back missed flowers and drops a deleted guest's", async () => {
    const sua = await registerGuest(server, '수아');
    const suaFlower = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, sua, { spotId: 't16-10', message: '곧 지워질 꽃' }),
    ).flower;
    await junhoClient.waitFor(
      (m) => m.type === 'flowerPlanted' && m.payload?.flowerId === suaFlower.flowerId,
    );
    const before = valueOf<GuestFlowers>(await readFlowers(server, junho));
    expect(before.flowers.map((f) => f.flowerId)).toEqual([suaFlower.flowerId]);

    // 준호 drops; while he is away 민지 plants and 수아 is deleted (no realtime for deletions).
    await junhoClient.close();
    const minjiFlower = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, minji, { spotId: 't17-10' }),
    ).flower;
    const { cookie } = await adminCookie(server);
    expect((await deleteGuest(server, cookie, sua.guestId)).status).toBe(200);

    junhoClient = await connectReady(server, junho.cookie);
    const after = valueOf<GuestFlowers>(await readFlowers(server, junho));
    expect(after.flowers.map((f) => f.flowerId)).toEqual([minjiFlower.flowerId]);
    expect(JSON.stringify(after)).not.toContain('곧 지워질 꽃');
    expect(after.myFlowerId).toBeNull();
  });
});
