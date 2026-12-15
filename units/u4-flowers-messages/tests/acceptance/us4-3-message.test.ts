// US4.3 메시지 남기기와 고치기 (FR5.3). Written before the implementation (plan Step 11).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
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
import { connectReady, isType } from '../support/ws-client';

const SIXTY = '가'.repeat(60);

describe('US4.3 leave and edit a message', () => {
  let server: TestServer;
  let minji: TestGuest;
  beforeEach(async () => {
    server = await startTestServer();
    minji = await registerGuest(server, '민지');
  });
  afterEach(async () => {
    await server.close();
  });

  it('AC4.3.1 Given a guest planting, When they add a message, Then the flower carries it', async () => {
    const answer = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, minji, { spotId: 't17-10', message: '  행복하세요  ' }),
    );
    expect(answer.flower.message?.text).toBe('행복하세요');
    const read = valueOf<GuestFlowers>(await readFlowers(server, minji));
    expect(read.flowers[0]?.message?.text).toBe('행복하세요');
  });

  it('AC4.3.2 Given the 60-character limit, Then 60 is saved, 61 is MESSAGE_TOO_LONG and blanks are MESSAGE_BLANK', async () => {
    const junho = await registerGuest(server, '준호');
    const sua = await registerGuest(server, '수아');
    const tooLong = await plantFlower(server, junho, { spotId: 't16-10', message: `${SIXTY}가` });
    expect(errorCodeOf(tooLong)).toBe('MESSAGE_TOO_LONG');
    const blank = await plantFlower(server, sua, { spotId: 't18-10', message: ' \n\t ' });
    expect(errorCodeOf(blank)).toBe('MESSAGE_BLANK');
    // A refused message plants no flower either.
    expect(valueOf<GuestFlowers>(await readFlowers(server, junho)).flowers).toEqual([]);

    const fits = await plantFlower(server, minji, { spotId: 't17-10', message: SIXTY });
    expect(valueOf<{ flower: FlowerView }>(fits).flower.message?.text).toBe(SIXTY);
    expect(errorCodeOf(await writeMessage(server, minji, { text: `${SIXTY}!` }))).toBe(
      'MESSAGE_TOO_LONG',
    );
    expect(errorCodeOf(await writeMessage(server, minji, { text: '   ' }))).toBe('MESSAGE_BLANK');
  });

  it('AC4.3.3 Given a planted flower, When the guest edits the message, Then others get messageUpdated', async () => {
    const watcher = await connectReady(server, (await registerGuest(server, '수아')).cookie);
    try {
      const flower = valueOf<{ flower: FlowerView }>(
        await plantFlower(server, minji, { spotId: 't17-10', message: '처음 글' }),
      ).flower;
      const edited = valueOf<{ messageId: string; text: string }>(
        await writeMessage(server, minji, { text: '고친 글' }),
      );
      expect(edited).toEqual({ messageId: flower.message?.messageId, text: '고친 글' });
      const update = await watcher.waitFor(isType('messageUpdated'));
      expect(update.payload).toEqual({
        messageId: flower.message?.messageId,
        flowerId: flower.flowerId,
        text: '고친 글',
      });
      // The same text again changes nothing and sends nothing (BR3.6).
      await writeMessage(server, minji, { text: '고친 글' });
      expect(await watcher.collect(isType('messageUpdated'), 300)).toEqual([]);
    } finally {
      await watcher.close();
    }
  });

  it("AC4.3.4 Given another guest's ids in the request, When a guest writes, Then only their own flower changes", async () => {
    const junho = await registerGuest(server, '준호');
    const theirs = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, junho, { spotId: 't16-10', message: '준호 글' }),
    ).flower;
    await plantFlower(server, minji, { spotId: 't17-10', message: '민지 글' });

    const answer = await writeMessage(server, minji, {
      text: '바꿔치기',
      flowerId: theirs.flowerId,
      messageId: theirs.message?.messageId,
      guestId: junho.guestId,
    });
    expect(answer.status).toBe(200);
    const read = valueOf<GuestFlowers>(await readFlowers(server, junho));
    const byName = Object.fromEntries(read.flowers.map((f) => [f.nickname, f.message?.text]));
    expect(byName).toEqual({ 준호: '준호 글', 민지: '바꿔치기' });

    const noFlower = await registerGuest(server, '수아');
    const refused = await writeMessage(server, noFlower, {
      text: '남의 꽃에',
      flowerId: theirs.flowerId,
    });
    expect(errorCodeOf(refused)).toBe('NO_FLOWER');
  });

  it('AC4.3.5 Given 5 writes in a minute, When the guest writes a 6th, Then TOO_MANY_WRITES, and after 60 seconds it works again', async () => {
    await plantFlower(server, minji, { spotId: 't17-10', message: '1' });
    for (const text of ['2', '3', '4', '5']) {
      expect((await writeMessage(server, minji, { text })).status).toBe(200);
    }
    const sixth = await writeMessage(server, minji, { text: '6' });
    expect(errorCodeOf(sixth)).toBe('TOO_MANY_WRITES');
    expect(sixth.status).toBe(429);
    server.clock.advance(60_000);
    expect((await writeMessage(server, minji, { text: '6' })).status).toBe(200);
  });
});
