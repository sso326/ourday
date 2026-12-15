// flower-service: W2 order, W4 order, publish failures, write limit under concurrency.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { seedFlowers } from '../support/seed';
import { createHarness, guest, type Harness } from '../support/service-harness';
import { createFailingDatabase, createTestDatabase, type TestDatabase } from '../support/test-db';

const codeOf = (r: { ok: boolean; error?: { code: string } }) => (r.ok ? 'OK' : r.error?.code);

describe('flower service: plant (W2)', () => {
  let db: TestDatabase;
  let h: Harness;
  beforeEach(async () => {
    db = await createTestDatabase();
    h = await createHarness(db);
  });
  afterEach(async () => {
    await db.close();
  });

  it('plants, saves, remembers and publishes flowerPlanted with the nickname', async () => {
    const minji = guest(h, 'g1', '민지');
    const r = await h.flowers.plant(minji, { spotId: 't17-10', message: '축하' });
    expect(r).toMatchObject({
      ok: true,
      value: { alreadyPlanted: false, flower: { nickname: '민지' } },
    });
    expect(h.channel.sent.map((m) => m.type)).toEqual(['flowerPlanted']);
    expect(h.store.size).toBe(1);
    const lines = h.logger.lines.filter((l) => l.obj.event === 'flowers.planted');
    expect(lines[0]?.obj).toMatchObject({ guestId: 'g1', spotId: 't17-10', hasMessage: true });
  });

  it('refuses in Memory Garden (MODE_CLOSED) and when the mode cannot be read (INTERNAL)', async () => {
    const minji = guest(h, 'g1', '민지');
    h.mode = 'memory';
    expect(codeOf(await h.flowers.plant(minji, { spotId: 't17-10' }))).toBe('MODE_CLOSED');
    h.mode = null;
    expect(await h.flowers.plant(minji, { spotId: 't17-10' })).toMatchObject({
      ok: false,
      error: { code: 'INTERNAL', retryable: true },
    });
    expect(h.store.size).toBe(0);
  });

  it('answers the first flower to a second plant, before the full and spot checks, without publishing', async () => {
    const minji = guest(h, 'g1', '민지');
    const first = await h.flowers.plant(minji, { spotId: 't17-10' });
    const again = await h.flowers.plant(minji, { spotId: 'nonsense', message: '   ' });
    expect(again).toEqual({
      ok: true,
      value: { flower: first.ok && first.value.flower, alreadyPlanted: true },
    });
    expect(h.channel.sent).toHaveLength(1);
  });

  it('checks full before the spot, and the spot before the message', async () => {
    const minji = guest(h, 'g1', '민지');
    expect(codeOf(await h.flowers.plant(minji, { spotId: 't33-15', message: '   ' }))).toBe(
      'SPOT_NOT_FOUND',
    );
    const fullDb = await createTestDatabase();
    try {
      await seedFlowers(fullDb, 360);
      const full = await createHarness(fullDb);
      expect(
        codeOf(await full.flowers.plant(guest(full, 'g1', '민지'), { spotId: 'nonsense' })),
      ).toBe('FLOWERS_FULL');
      expect(full.logger.events()).toContain('flowers.full');
    } finally {
      await fullDb.close();
    }
  });

  it('plants no flower when the message is refused, and logs only the code', async () => {
    const minji = guest(h, 'g1', '민지');
    expect(
      codeOf(await h.flowers.plant(minji, { spotId: 't17-10', message: '가'.repeat(61) })),
    ).toBe('MESSAGE_TOO_LONG');
    expect(codeOf(await h.flowers.plant(minji, { spotId: 't17-10', message: '안\u0000녕' }))).toBe(
      'MESSAGE_INVALID',
    );
    expect(h.store.size).toBe(0);
    expect(
      h.logger.lines.filter((l) => l.obj.event === 'messages.rejected').map((l) => l.obj),
    ).toEqual([
      { event: 'messages.rejected', code: 'MESSAGE_TOO_LONG' },
      { event: 'messages.rejected', code: 'MESSAGE_INVALID' },
    ]);
  });

  it('answers success even when publishing fails, and logs flowers.broadcast_failed', async () => {
    h.channel.failWith = 'INVALID_MESSAGE';
    const r = await h.flowers.plant(guest(h, 'g1', '민지'), {
      spotId: 't17-10',
      message: '비밀 아닌 글',
    });
    expect(r.ok).toBe(true);
    const failed = h.logger.lines.find((l) => l.obj.event === 'flowers.broadcast_failed');
    expect(failed?.obj).toMatchObject({ type: 'flowerPlanted', code: 'INVALID_MESSAGE' });
    expect(h.logger.text()).not.toContain('비밀 아닌 글');
    expect(h.logger.text()).not.toContain('민지');
  });

  it('keeps memory unchanged and logs flowers.store_failed when the store fails', async () => {
    const failing = await createHarness(db);
    // Swap in a repository on a dead database after start.
    const { createFlowerRepository } = await import('../../server/records/flower-repository');
    Object.assign(
      failing.repo,
      createFlowerRepository({ db: createFailingDatabase(), logger: failing.logger }),
    );
    const r = await failing.flowers.plant(guest(failing, 'g1', '민지'), { spotId: 't17-10' });
    expect(r).toMatchObject({ ok: false, error: { code: 'INTERNAL', retryable: true } });
    expect(failing.store.size).toBe(0);
    expect(failing.channel.sent).toEqual([]);
    expect(failing.logger.events()).toContain('flowers.store_failed');
  });
});

describe('flower service: write my message (W4)', () => {
  let db: TestDatabase;
  let h: Harness;
  beforeEach(async () => {
    db = await createTestDatabase();
    h = await createHarness(db);
  });
  afterEach(async () => {
    await db.close();
  });

  it('attaches a first message, then edits it, publishing messageUpdated each time the row changes', async () => {
    const minji = guest(h, 'g1', '민지');
    await h.flowers.plant(minji, { spotId: 't17-10' });
    const first = await h.flowers.writeMessage(minji, '붙인 글');
    expect(first.ok && first.value.text).toBe('붙인 글');
    await h.flowers.writeMessage(minji, '고친 글');
    await h.flowers.writeMessage(minji, '  고친 글 ');
    expect(h.channel.sent.map((m) => m.type)).toEqual([
      'flowerPlanted',
      'messageUpdated',
      'messageUpdated',
    ]);
  });

  it('refuses without a flower (NO_FLOWER) and in Memory Garden (MODE_CLOSED)', async () => {
    const minji = guest(h, 'g1', '민지');
    expect(codeOf(await h.flowers.writeMessage(minji, '글'))).toBe('NO_FLOWER');
    await h.flowers.plant(minji, { spotId: 't17-10' });
    h.mode = 'memory';
    expect(codeOf(await h.flowers.writeMessage(minji, '글'))).toBe('MODE_CLOSED');
  });

  it('lets concurrent writes by one guest pass 5 together, never more (BR3.3)', async () => {
    const minji = guest(h, 'g1', '민지');
    await h.flowers.plant(minji, { spotId: 't17-10' });
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) => h.flowers.writeMessage(minji, `글 ${i}`)),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(5);
    expect(results.filter((r) => !r.ok).map(codeOf)).toEqual(Array(3).fill('TOO_MANY_WRITES'));
  });

  it('does not count refused writes or a plant without a message', async () => {
    const minji = guest(h, 'g1', '민지');
    await h.flowers.plant(minji, { spotId: 't17-10' });
    for (let i = 0; i < 3; i += 1) await h.flowers.writeMessage(minji, '   ');
    for (let i = 0; i < 5; i += 1)
      expect((await h.flowers.writeMessage(minji, `글 ${i}`)).ok).toBe(true);
    expect(codeOf(await h.flowers.writeMessage(minji, '여섯'))).toBe('TOO_MANY_WRITES');
  });

  it('never sends a messageUpdated with text after messageHidden when hide and edit arrive together', async () => {
    const minji = guest(h, 'g1', '민지');
    const planted = await h.flowers.plant(minji, { spotId: 't17-10', message: '처음' });
    const messageId = planted.ok ? (planted.value.flower.message?.messageId ?? '') : '';
    await Promise.all([
      h.moderation.hide('admin-1', messageId),
      h.flowers.writeMessage(minji, '동시에'),
      h.flowers.writeMessage(minji, '또 동시에'),
    ]);
    const types = h.channel.sent.map((m) => m.type);
    const hiddenAt = types.indexOf('messageHidden');
    expect(hiddenAt).toBeGreaterThan(0);
    expect(types.slice(hiddenAt + 1)).not.toContain('messageUpdated');
    expect(codeOf(await h.flowers.writeMessage(minji, '숨긴 뒤'))).toBe('MESSAGE_HIDDEN');
  });

  it('lists flowers for a guest with myFlowerId and writable, hidden text as null', async () => {
    const minji = guest(h, 'g1', '민지');
    const planted = await h.flowers.plant(minji, { spotId: 't17-10', message: '숨길 글' });
    const messageId = planted.ok ? (planted.value.flower.message?.messageId ?? '') : '';
    await h.moderation.hide('admin-1', messageId);
    const list = await h.flowers.listForGuest('g1');
    expect(list).toMatchObject({
      ok: true,
      value: { myFlowerId: planted.ok && planted.value.flower.flowerId, writable: true },
    });
    expect(JSON.stringify(list)).not.toContain('숨길 글');
    h.mode = 'memory';
    expect(
      (await h.flowers.listForGuest('g2')).ok && (await h.flowers.listForGuest('g2')),
    ).toMatchObject({
      value: { myFlowerId: null, writable: false },
    });
  });
});
