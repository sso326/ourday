import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { afterFailure, LOCK_MS, type LockoutState } from '../../domain/lockout';
import { createLockoutRepository, STALE_AFTER_MS } from '../../server/lockout-repository';
import { createFailingDatabase, createTestDatabase, type TestDatabase } from '../support/test-db';

const NOW = new Date('2027-01-05T03:00:00.000Z');
const at = (ms: number) => new Date(NOW.getTime() + ms);

describe('lockout repository (BR5.2, BR5.3, storage clean-up)', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = await createTestDatabase();
  });
  afterEach(async () => {
    await db.close();
  });

  const value = <T>(result: { ok: true; value: T } | { ok: false }): T => {
    if (!result.ok) throw new Error('expected ok');
    return result.value;
  };

  it('two wrong codes at the same time are both counted', async () => {
    const repo = createLockoutRepository(db);
    await Promise.all([repo.recordFailure('key-a', NOW), repo.recordFailure('key-a', NOW)]);
    expect(value(await repo.get('key-a'))).toEqual({ failedCount: 2, lockedUntil: null });
  });

  it('follows the domain rule: the fifth wrong code locks for ten minutes and resets the count', async () => {
    const repo = createLockoutRepository(db);
    let expected: LockoutState | null = null;
    for (let i = 0; i < 5; i += 1) {
      expected = afterFailure(expected, NOW);
      expect(value(await repo.recordFailure('key-b', NOW))).toEqual(expected);
    }
    expect(value(await repo.get('key-b'))).toEqual({ failedCount: 0, lockedUntil: at(LOCK_MS) });
    // While locked nothing changes; after the lock it counts from 1.
    expect(value(await repo.recordFailure('key-b', at(1_000)))).toEqual({
      failedCount: 0,
      lockedUntil: at(LOCK_MS),
    });
    expect(value(await repo.recordFailure('key-b', at(LOCK_MS)))).toEqual({
      failedCount: 1,
      lockedUntil: at(LOCK_MS),
    });
  });

  it('a right code clears the row; other devices are untouched', async () => {
    const repo = createLockoutRepository(db);
    await repo.recordFailure('key-c', NOW);
    await repo.recordFailure('key-d', NOW);
    expect(value(await repo.clear('key-c'))).toEqual({ cleared: 1 });
    expect(value(await repo.get('key-c'))).toBeNull();
    expect(value(await repo.get('key-d'))).toEqual({ failedCount: 1, lockedUntil: null });
  });

  it('clean-up keeps locked rows and rows changed within a day, removes quiet open ones', async () => {
    const repo = createLockoutRepository(db);
    await repo.recordFailure('quiet-open', NOW);
    for (let i = 0; i < 5; i += 1) await repo.recordFailure('locked-long', at(STALE_AFTER_MS - LOCK_MS / 2));
    await repo.recordFailure('today', at(STALE_AFTER_MS));

    const later = at(STALE_AFTER_MS + 1);
    expect(value(await repo.purgeStale(later))).toEqual({ removed: 1 });
    expect(value(await repo.get('quiet-open'))).toBeNull();
    expect(value(await repo.get('locked-long'))).not.toBeNull();
    expect(value(await repo.get('today'))).not.toBeNull();
  });

  it('updates updated_at on every write', async () => {
    const repo = createLockoutRepository(db);
    await repo.recordFailure('key-e', NOW);
    await repo.recordFailure('key-e', at(5_000));
    const row = await db.query<{ updated_at: Date }>(
      'SELECT updated_at FROM recovery_lockout WHERE lock_key = $1',
      ['key-e'],
    );
    expect(row.rows[0]?.updated_at.toISOString()).toBe(at(5_000).toISOString());
  });

  it('a store failure comes back as INTERNAL (retryable), never a throw', async () => {
    const repo = createLockoutRepository(createFailingDatabase());
    for (const result of [
      await repo.get('k'),
      await repo.recordFailure('k', NOW),
      await repo.clear('k'),
      await repo.purgeStale(NOW),
    ]) {
      expect(result).toMatchObject({ ok: false, error: { code: 'INTERNAL', retryable: true } });
    }
  });
});
