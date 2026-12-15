// moderation-service (BR4.2, BR4.3, BR4.5), C8 reader, C7 step, flower-store start checks.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { computeFlowerSpots } from '../../domain/flower-spots';
import { createFlowerRepository } from '../../server/records/flower-repository';
import { loadFlowerStore } from '../../server/records/flower-store';
import { createCapturingLogger } from '../support/capturing-logger';
import { createHarness, guest, type Harness } from '../support/service-harness';
import { createFailingDatabase, createTestDatabase, type TestDatabase } from '../support/test-db';

const spots = () => {
  const r = computeFlowerSpots();
  if (!r.ok) throw new Error('spots');
  return r.value;
};
const noGuests = {
  getGuest: async () => ({
    ok: false as const,
    error: { code: 'NOT_FOUND', retryable: false, message: '' },
  }),
};

describe('moderation service', () => {
  let db: TestDatabase;
  let h: Harness;
  let messageId: string;
  beforeEach(async () => {
    db = await createTestDatabase();
    h = await createHarness(db);
    const planted = await h.flowers.plant(guest(h, 'g1', '민지'), {
      spotId: 't17-10',
      message: '숨길 글',
    });
    messageId = planted.ok ? (planted.value.flower.message?.messageId ?? '') : '';
  });
  afterEach(async () => {
    await db.close();
  });

  it('hides once: messageHidden without text, a log line with ids only, and a second hide changes nothing', async () => {
    expect(await h.moderation.hide('admin-1', messageId)).toEqual({
      ok: true,
      value: { messageId, hidden: true },
    });
    expect(await h.moderation.hide('admin-1', messageId)).toEqual({
      ok: true,
      value: { messageId, hidden: true },
    });
    const hidden = h.channel.sent.filter((m) => m.type === 'messageHidden');
    expect(hidden).toHaveLength(1);
    expect(JSON.stringify(hidden)).not.toContain('숨길 글');
    expect(h.logger.lines.find((l) => l.obj.event === 'messages.hidden')?.obj).toEqual({
      event: 'messages.hidden',
      messageId,
      adminId: 'admin-1',
    });
  });

  it('shows again with messageShown carrying the text', async () => {
    await h.moderation.hide('admin-1', messageId);
    expect(await h.moderation.show('admin-1', messageId)).toEqual({
      ok: true,
      value: { messageId, hidden: false },
    });
    expect(h.channel.sent.at(-1)).toEqual({
      type: 'messageShown',
      payload: { messageId, flowerId: expect.any(String), text: '숨길 글' },
    });
    expect(h.logger.events()).toContain('messages.shown');
  });

  it('answers MESSAGE_NOT_FOUND for an unknown message', async () => {
    expect(await h.moderation.hide('admin-1', 'nope')).toMatchObject({
      ok: false,
      error: { code: 'MESSAGE_NOT_FOUND' },
    });
    expect(await h.moderation.show('admin-1', 'nope')).toMatchObject({
      ok: false,
      error: { code: 'MESSAGE_NOT_FOUND' },
    });
  });

  it('lists every message, hidden ones too, newest updatedAt first', async () => {
    h.clock.advance(1_000);
    await h.flowers.plant(guest(h, 'g2', '준호'), { spotId: 't16-10', message: '두 번째' });
    await h.moderation.hide('admin-1', messageId);
    const list = await h.moderation.list();
    expect(list.ok && list.value.messages.map((m) => [m.nickname, m.text, m.hidden])).toEqual([
      ['준호', '두 번째', false],
      ['민지', '숨길 글', true],
    ]);
    expect(list.ok && list.value.messages[1]?.hiddenAt).toBe('2027-01-05T03:00:01.000Z');
  });
});

describe('C8 reader and C7 step on the services', () => {
  let db: TestDatabase;
  let h: Harness;
  beforeEach(async () => {
    db = await createTestDatabase();
    h = await createHarness(db);
  });
  afterEach(async () => {
    await db.close();
  });

  it('counts records per guest and drops a deleted guest everywhere, including write times', async () => {
    const minji = guest(h, 'g1', '민지');
    await h.flowers.plant(minji, { spotId: 't17-10', message: '1' });
    for (const t of ['2', '3', '4', '5']) await h.flowers.writeMessage(minji, t);
    expect(await h.reader.countRecordsByGuest(['g1', 'g2'])).toEqual({
      ok: true,
      value: { g1: 2, g2: 0 },
    });
    const sentBefore = h.channel.sent.length;
    expect(await h.deletion.deleteOne('g1')).toEqual({ ok: true, value: { removed: 2 } });
    expect(h.channel.sent).toHaveLength(sentBefore);
    expect(await h.reader.listVisibleFlowers()).toEqual({ ok: true, value: [] });
    expect(h.store.writeTimes('g1')).toEqual([]);
    // The same guest id plants again (a recreated guest would get a new id; this checks memory).
    expect((await h.flowers.plant(minji, { spotId: 't17-10', message: '다시' })).ok).toBe(true);
  });

  it('keeps memory when the deletion fails in the store', async () => {
    await h.flowers.plant(guest(h, 'g1', '민지'), { spotId: 't17-10' });
    Object.assign(
      h.repo,
      createFlowerRepository({ db: createFailingDatabase(), logger: h.logger }),
    );
    expect(await h.deletion.deleteOne('g1')).toMatchObject({
      ok: false,
      error: { code: 'INTERNAL' },
    });
    expect(h.store.size).toBe(1);
  });
});

describe('flower store start', () => {
  it('logs flowers.loaded with counts only', async () => {
    const db = await createTestDatabase();
    try {
      const logger = createCapturingLogger();
      const repo = createFlowerRepository({ db, logger });
      await db.query("INSERT INTO flower VALUES ('f1', 'g1', 't17-10', now())");
      await db.query(
        "INSERT INTO flower_message (message_id, flower_id, text, hidden, hidden_at, hidden_by, created_at, updated_at) VALUES ('m1', 'f1', '비밀', true, now(), 'a1', now(), now())",
      );
      const store = await loadFlowerStore({ repo, spots: spots(), guests: noGuests, logger });
      expect(store.ok).toBe(true);
      expect(logger.lines[0]?.obj).toEqual({
        event: 'flowers.loaded',
        flowers: 1,
        messages: 1,
        hiddenMessages: 1,
        spots: 360,
        candidates: 380,
      });
      expect(logger.text()).not.toContain('비밀');
    } finally {
      await db.close();
    }
  });

  it('does not start when a stored spot is not among the 360 (BR1.5)', async () => {
    const db = await createTestDatabase();
    try {
      const logger = createCapturingLogger();
      await db.query("INSERT INTO flower VALUES ('f1', 'g1', 't33-15', now())");
      const store = await loadFlowerStore({
        repo: createFlowerRepository({ db, logger }),
        spots: spots(),
        guests: noGuests,
        logger,
      });
      expect(store).toMatchObject({ ok: false, error: { code: 'SPOT_MISMATCH' } });
      expect(logger.lines[0]?.obj).toMatchObject({
        event: 'flowers.spot_mismatch',
        spotIds: ['t33-15'],
      });
    } finally {
      await db.close();
    }
  });

  it('does not start when the store cannot be reached', async () => {
    const logger = createCapturingLogger();
    const store = await loadFlowerStore({
      repo: createFlowerRepository({ db: createFailingDatabase(), logger }),
      spots: spots(),
      guests: noGuests,
      logger,
    });
    expect(store).toMatchObject({ ok: false, error: { code: 'INTERNAL' } });
    expect(logger.events()).toEqual(['flowers.store_failed']);
  });
});
