import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createLoginThrottleRepository,
  type ThrottlePolicy,
} from '../../server/access/login-throttle-repository';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

const T0 = new Date('2027-01-05T03:00:00.000Z');
const MIN = 60_000;
const at = (ms: number) => new Date(T0.getTime() + ms);
const POLICY: ThrottlePolicy = { maxFailures: 5, lockMs: 15 * MIN, maxRows: 1000 };

describe('AdminLoginThrottle repository', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await createTestDatabase();
  });
  afterEach(async () => {
    await db.close();
  });

  const fail = (key: string, ms: number) =>
    createLoginThrottleRepository(db).recordFailure(key, at(ms), POLICY);

  it('counts the first failure without a lock', async () => {
    expect(await fail('bride', 0)).toEqual({
      loginIdKey: 'bride',
      failedCount: 1,
      lastFailedAt: T0,
      lockedUntil: null,
    });
  });

  it('locks for 15 minutes on the 5th failure, not the 4th', async () => {
    for (let i = 0; i < 3; i += 1) await fail('bride', i * 1000);
    expect((await fail('bride', 3000)).lockedUntil).toBeNull();
    const fifth = await fail('bride', 4000);
    expect(fifth).toMatchObject({ failedCount: 5, lockedUntil: at(4000 + 15 * MIN) });
  });

  it('counts concurrent failures for the same id one by one', async () => {
    await Promise.all(Array.from({ length: 5 }, (_, i) => fail('groom', i)));
    const row = await createLoginThrottleRepository(db).get('groom');
    expect(row?.failedCount).toBe(5);
    expect(row?.lockedUntil).not.toBeNull();
  });

  it('keeps an active lock as it is when another failure slips in', async () => {
    for (let i = 0; i < 5; i += 1) await fail('bride', 0);
    const during = await fail('bride', 5 * MIN);
    expect(during.lockedUntil).toEqual(at(15 * MIN));
  });

  it('starts counting again from 1 after the lock ended, and after 15 quiet minutes', async () => {
    for (let i = 0; i < 5; i += 1) await fail('bride', 0);
    expect(await fail('bride', 15 * MIN)).toMatchObject({ failedCount: 1, lockedUntil: null });
    await fail('groom', 0);
    expect((await fail('groom', 15 * MIN - 1)).failedCount).toBe(2);
    expect((await fail('groom', 30 * MIN)).failedCount).toBe(1);
  });

  it('clears one id', async () => {
    await fail('bride', 0);
    await fail('groom', 0);
    const repo = createLoginThrottleRepository(db);
    expect(await repo.clear('bride')).toBe(1);
    expect(await repo.get('bride')).toBeNull();
    expect(await repo.get('groom')).not.toBeNull();
  });

  /** n records `seed-0001`.. with lastFailedAt T0 + i seconds (seed-0001 is the oldest). */
  async function seed(n: number): Promise<void> {
    await db.query(
      `INSERT INTO admin_login_throttle (login_id_key, failed_count, last_failed_at)
       SELECT 'seed-' || lpad(i::text, 4, '0'), 1, $1::timestamptz + (i * interval '1 second')
         FROM generate_series(1, $2::int) AS i`,
      [T0, n],
    );
  }
  const rowCount = async () =>
    Number(
      (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM admin_login_throttle')).rows[0]
        ?.n,
    );
  const exists = async (key: string) => (await createLoginThrottleRepository(db).get(key)) !== null;

  it('keeps at most 1,000 records: 999 + 1 new is 1,000, the 1,001st removes the oldest (BR1.2)', async () => {
    await seed(999);
    await fail('new-a', 2 * 60 * MIN);
    expect(await rowCount()).toBe(1000);
    expect(await exists('seed-0001')).toBe(true);

    await fail('new-b', 2 * 60 * MIN + 1);
    expect(await rowCount()).toBe(1000);
    expect(await exists('seed-0001')).toBe(false);
    expect(await exists('seed-0002')).toBe(true);
    expect(await exists('new-a')).toBe(true);
    expect(await exists('new-b')).toBe(true);
  });

  it('does not trim when a failure only updates an existing record', async () => {
    await seed(1000);
    expect((await fail('seed-0500', 2 * 60 * MIN)).failedCount).toBe(1);
    expect(await rowCount()).toBe(1000);
    expect(await exists('seed-0001')).toBe(true);
  });

  it('never removes the record it just made, even when its lastFailedAt is the oldest', async () => {
    await seed(1000);
    await fail('late-clock', -60 * MIN);
    expect(await rowCount()).toBe(1000);
    expect(await exists('late-clock')).toBe(true);
    expect(await exists('seed-0001')).toBe(false);
  });

  it('purges rows that are not locked and quiet for 15 minutes, and keeps the rest', async () => {
    await fail('quiet', 0);
    await fail('recent', 10 * MIN);
    for (let i = 0; i < 5; i += 1) await fail('locked', 10 * MIN);
    const repo = createLoginThrottleRepository(db);
    expect(await repo.purgeStale(at(15 * MIN), POLICY)).toBe(1);
    expect(await repo.get('quiet')).toBeNull();
    expect(await repo.get('recent')).not.toBeNull();
    expect(await repo.get('locked')).not.toBeNull();
    expect(await repo.purgeStale(at(25 * MIN), POLICY)).toBe(2);
  });
});
