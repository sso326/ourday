// flower-repository against PGlite with every Unit's migrations (plan Step 14).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createFlowerRepository,
  type FlowerRepository,
} from '../../server/records/flower-repository';
import { createCapturingLogger, type CapturingLogger } from '../support/capturing-logger';
import { createFailingDatabase, createTestDatabase, type TestDatabase } from '../support/test-db';

const AT = new Date('2027-01-05T03:00:00.000Z');

describe('flower repository', () => {
  let db: TestDatabase;
  let logger: CapturingLogger;
  let repo: FlowerRepository;
  beforeEach(async () => {
    db = await createTestDatabase();
    logger = createCapturingLogger();
    repo = createFlowerRepository({ db, logger });
  });
  afterEach(async () => {
    await db.close();
  });

  const plant = (flowerId: string, guestId: string, spotId: string, text?: string) =>
    repo.insertFlower({
      flowerId,
      guestId,
      spotId,
      plantedAt: AT,
      message: text ? { messageId: `m-${flowerId}`, text } : null,
    });

  it('saves a flower with its message and reads them back', async () => {
    const saved = await plant('f1', 'g1', 't17-10', '축하해요');
    expect(saved).toMatchObject({
      ok: true,
      value: { flowerId: 'f1', message: { text: '축하해요' } },
    });
    const all = await repo.loadAll();
    expect(all).toEqual({
      ok: true,
      value: [
        {
          flowerId: 'f1',
          guestId: 'g1',
          spotId: 't17-10',
          plantedAt: AT,
          message: {
            messageId: 'm-f1',
            flowerId: 'f1',
            text: '축하해요',
            hidden: false,
            hiddenAt: null,
            hiddenBy: null,
            createdAt: AT,
            updatedAt: AT,
          },
        },
      ],
    });
  });

  it('lets only one of two concurrent saves on the same spot through (SPOT_TAKEN)', async () => {
    const results = await Promise.all([
      plant('f1', 'g1', 't17-10', '하나'),
      plant('f2', 'g2', 't17-10', '둘'),
    ]);
    const codes = results.map((r) => (r.ok ? 'OK' : r.error.code)).sort();
    expect(codes).toEqual(['OK', 'SPOT_TAKEN']);
    const count = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM flower_message');
    expect(count.rows[0]?.n).toBe(1);
  });

  it('lets only one of two concurrent saves by the same guest through (ALREADY_PLANTED)', async () => {
    const results = await Promise.all([plant('f1', 'g1', 't17-10'), plant('f2', 'g1', 't16-10')]);
    expect(results.map((r) => (r.ok ? 'OK' : r.error.code)).sort()).toEqual([
      'ALREADY_PLANTED',
      'OK',
    ]);
  });

  it('adds a first message once, then edits it only while it is not hidden', async () => {
    await plant('f1', 'g1', 't17-10');
    expect(
      (await repo.insertMessage({ messageId: 'm1', flowerId: 'f1', text: '처음', at: AT })).ok,
    ).toBe(true);
    expect(
      await repo.insertMessage({ messageId: 'm2', flowerId: 'f1', text: '또', at: AT }),
    ).toMatchObject({
      ok: false,
      error: { code: 'MESSAGE_EXISTS' },
    });
    expect(await repo.updateMessageText('m1', '고침', AT)).toEqual({
      ok: true,
      value: { changed: 1 },
    });
    expect(await repo.hideMessage('m1', 'admin-1', AT)).toEqual({
      ok: true,
      value: { changed: 1 },
    });
    expect(await repo.hideMessage('m1', 'admin-1', AT)).toEqual({
      ok: true,
      value: { changed: 0 },
    });
    expect(await repo.updateMessageText('m1', '숨긴 뒤 고침', AT)).toEqual({
      ok: true,
      value: { changed: 0 },
    });
    const hidden = await repo.loadAll();
    expect(hidden.ok && hidden.value[0]?.message).toMatchObject({
      text: '고침',
      hidden: true,
      hiddenBy: 'admin-1',
    });
    expect(await repo.showMessage('m1')).toEqual({ ok: true, value: { changed: 1 } });
    expect(await repo.showMessage('m1')).toEqual({ ok: true, value: { changed: 0 } });
  });

  it('deletes one guest flower and message, counting both, and is idempotent', async () => {
    await plant('f1', 'g1', 't17-10', '글');
    await plant('f2', 'g2', 't16-10');
    expect(await repo.deleteByGuest('g1')).toEqual({ ok: true, value: { removed: 2 } });
    expect(await repo.deleteByGuest('g1')).toEqual({ ok: true, value: { removed: 0 } });
    expect(await repo.deleteAll()).toEqual({ ok: true, value: { removed: 1 } });
    expect(await repo.deleteAll()).toEqual({ ok: true, value: { removed: 0 } });
  });

  it('answers INTERNAL and logs flowers.store_failed when the store cannot be reached', async () => {
    const failing = createFlowerRepository({ db: createFailingDatabase(), logger });
    expect(await failing.loadAll()).toMatchObject({
      ok: false,
      error: { code: 'INTERNAL', retryable: true },
    });
    expect(
      await failing.insertFlower({
        flowerId: 'f1',
        guestId: 'g1',
        spotId: 't17-10',
        plantedAt: AT,
        message: { messageId: 'm1', text: '로그에 남으면 안 되는 글' },
      }),
    ).toMatchObject({ ok: false, error: { code: 'INTERNAL' } });
    expect(await failing.deleteByGuest('g1')).toMatchObject({
      ok: false,
      error: { code: 'INTERNAL' },
    });
    expect(logger.lines.map((l) => l.obj.operation)).toEqual(['load', 'plant', 'delete.one']);
    expect(logger.events().every((e) => e === 'flowers.store_failed')).toBe(true);
    expect(logger.text()).not.toContain('로그에 남으면 안 되는 글');
  });
});
