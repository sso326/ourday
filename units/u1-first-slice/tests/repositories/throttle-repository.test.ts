import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createThrottleRepository,
  REGISTRATIONS_PER_MINUTE,
} from '../../server/identity/throttle-repository';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

const T0 = new Date('2027-01-05T03:00:00Z');
const at = (ms: number) => new Date(T0.getTime() + ms);

describe('BR4.4 ThrottleRepository', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await createTestDatabase();
  });
  afterEach(async () => {
    await db.close();
  });

  it('allows 30 attempts in a minute and refuses the 31st', async () => {
    const repo = createThrottleRepository(db);
    for (let i = 0; i < REGISTRATIONS_PER_MINUTE; i += 1) {
      expect((await repo.hit('ip-a', at(i * 100))).allowed).toBe(true);
    }
    expect((await repo.hit('ip-a', at(5_000))).allowed).toBe(false);
    const row = await db.query<{ count: number }>(
      `SELECT count FROM registration_throttle WHERE source_key = 'ip-a'`,
    );
    expect(row.rows[0]?.count).toBe(30);
  });

  it('starts a new window a minute after the first attempt', async () => {
    const repo = createThrottleRepository(db);
    for (let i = 0; i < REGISTRATIONS_PER_MINUTE; i += 1) await repo.hit('ip-a', T0);
    expect((await repo.hit('ip-a', at(59_999))).allowed).toBe(false);
    expect((await repo.hit('ip-a', at(60_000))).allowed).toBe(true);
    const row = await db.query<{ count: number }>(
      `SELECT count FROM registration_throttle WHERE source_key = 'ip-a'`,
    );
    expect(row.rows[0]?.count).toBe(1);
  });

  it('counts each source separately', async () => {
    const repo = createThrottleRepository(db);
    for (let i = 0; i < REGISTRATIONS_PER_MINUTE; i += 1) await repo.hit('ip-a', T0);
    expect((await repo.hit('ip-b', T0)).allowed).toBe(true);
  });

  it('never lets parallel attempts go past the limit', async () => {
    const repo = createThrottleRepository(db);
    const results = await Promise.all(Array.from({ length: 40 }, () => repo.hit('ip-a', T0)));
    expect(results.filter((r) => r.allowed)).toHaveLength(30);
  });

  it('purges expired windows and deletes all', async () => {
    const repo = createThrottleRepository(db);
    await repo.hit('ip-a', T0);
    await repo.hit('ip-b', at(30_000));
    expect(await repo.purgeExpired(at(60_000))).toBe(1);
    expect(await repo.deleteAll()).toBe(1);
  });
});
