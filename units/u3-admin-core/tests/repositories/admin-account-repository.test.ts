import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ADMIN_ACCOUNT_LOGIN_KEY_CONSTRAINT,
  createAdminAccountRepository,
  type AdminAccountRow,
} from '../../server/access/admin-account-repository';
import { isUniqueViolation } from '../../server/db/queryable';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

const T0 = new Date('2027-01-05T03:00:00.000Z');
const account = (adminId: string, key: string): AdminAccountRow => ({
  adminId,
  loginId: key.toUpperCase(),
  loginIdKey: key,
  displayName: '신부',
  passwordHash: 'scrypt$hash',
  passwordChangedAt: T0,
  createdAt: T0,
});

describe('AdminAccount repository', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await createTestDatabase();
  });
  afterEach(async () => {
    await db.close();
  });

  it('inserts and finds by login id key and by id', async () => {
    const repo = createAdminAccountRepository(db);
    await repo.insert(account('a1', 'bride'));
    expect(await repo.findByLoginIdKey('bride')).toEqual(account('a1', 'bride'));
    expect(await repo.findById('a1')).toEqual(account('a1', 'bride'));
  });

  it('returns null for an unknown key or id', async () => {
    const repo = createAdminAccountRepository(db);
    expect(await repo.findByLoginIdKey('nobody')).toBeNull();
    expect(await repo.findById('nobody')).toBeNull();
  });

  it('refuses a duplicate login id key with the named unique violation', async () => {
    const repo = createAdminAccountRepository(db);
    await repo.insert(account('a1', 'bride'));
    const error = await repo.insert(account('a2', 'bride')).catch((e: unknown) => e);
    expect(isUniqueViolation(error, ADMIN_ACCOUNT_LOGIN_KEY_CONSTRAINT)).toBe(true);
    expect(await repo.count()).toBe(1);
  });

  it('counts accounts', async () => {
    const repo = createAdminAccountRepository(db);
    expect(await repo.count()).toBe(0);
    await repo.insert(account('a1', 'bride'));
    await repo.insert(account('a2', 'groom'));
    expect(await repo.count()).toBe(2);
  });

  it('updates the password hash and time, and reports 0 for an unknown account', async () => {
    const repo = createAdminAccountRepository(db);
    await repo.insert(account('a1', 'bride'));
    const later = new Date('2027-02-01T00:00:00.000Z');
    expect(await repo.updatePassword('a1', 'scrypt$new', later)).toBe(1);
    expect(await repo.findById('a1')).toMatchObject({
      passwordHash: 'scrypt$new',
      passwordChangedAt: later,
    });
    expect(await repo.updatePassword('nobody', 'x', later)).toBe(0);
  });

  it('can lock the table for account creation inside a transaction', async () => {
    await db.transaction(async (tx) => {
      const repo = createAdminAccountRepository(tx);
      await repo.lockForCreate();
      await repo.insert(account('a1', 'bride'));
    });
    expect(await createAdminAccountRepository(db).count()).toBe(1);
  });
});
