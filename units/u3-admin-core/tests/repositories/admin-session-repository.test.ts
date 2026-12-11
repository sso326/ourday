import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAdminAccountRepository } from '../../server/access/admin-account-repository';
import { createAdminSessionRepository } from '../../server/access/admin-session-repository';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

const T0 = new Date('2027-01-05T03:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;
const at = (ms: number) => new Date(T0.getTime() + ms);

describe('AdminSession repository', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await createTestDatabase();
    const accounts = createAdminAccountRepository(db);
    for (const [id, key, name] of [
      ['a1', 'bride', '신부'],
      ['a2', 'groom', '진용'],
    ] as const) {
      await accounts.insert({
        adminId: id,
        loginId: key,
        loginIdKey: key,
        displayName: name,
        passwordHash: 'h',
        passwordChangedAt: T0,
        createdAt: T0,
      });
    }
  });
  afterEach(async () => {
    await db.close();
  });

  const insert = (id: string, adminId: string, hash: string, expiresAt = at(60 * DAY)) =>
    createAdminSessionRepository(db).insert({
      sessionId: id,
      adminId,
      secretHash: hash,
      createdAt: T0,
      expiresAt,
    });

  it('finds a session by secret hash with its account display name', async () => {
    await insert('s1', 'a1', 'hash-1');
    expect(await createAdminSessionRepository(db).findBySecretHash('hash-1')).toEqual({
      session: {
        sessionId: 's1',
        adminId: 'a1',
        secretHash: 'hash-1',
        createdAt: T0,
        expiresAt: at(60 * DAY),
        revokedAt: null,
      },
      displayName: '신부',
    });
  });

  it('returns null for an unknown hash', async () => {
    expect(await createAdminSessionRepository(db).findBySecretHash('missing')).toBeNull();
  });

  it('refuses a duplicate secret hash', async () => {
    await insert('s1', 'a1', 'hash-1');
    await expect(insert('s2', 'a2', 'hash-1')).rejects.toMatchObject({ code: '23505' });
  });

  it('revokes one session once', async () => {
    await insert('s1', 'a1', 'hash-1');
    const repo = createAdminSessionRepository(db);
    expect(await repo.revokeBySecretHash('hash-1', at(1000))).toBe(1);
    expect(await repo.revokeBySecretHash('hash-1', at(2000))).toBe(0);
    expect((await repo.findBySecretHash('hash-1'))?.session.revokedAt).toEqual(at(1000));
  });

  it('revokes every live session of one account only', async () => {
    await insert('s1', 'a1', 'hash-1');
    await insert('s2', 'a1', 'hash-2');
    await insert('s3', 'a2', 'hash-3');
    const repo = createAdminSessionRepository(db);
    expect(await repo.revokeAllForAdmin('a1', at(1000))).toBe(2);
    expect((await repo.findBySecretHash('hash-3'))?.session.revokedAt).toBeNull();
  });

  it('purges expired (at the exact expiry) and revoked sessions, and keeps live ones', async () => {
    await insert('s1', 'a1', 'expired', at(DAY));
    await insert('s2', 'a1', 'live', at(DAY + 1));
    await insert('s3', 'a2', 'revoked', at(60 * DAY));
    const repo = createAdminSessionRepository(db);
    await repo.revokeBySecretHash('revoked', at(10));
    expect(await repo.purgeFinished(at(DAY))).toBe(2);
    expect(await repo.findBySecretHash('live')).not.toBeNull();
    expect(await repo.findBySecretHash('expired')).toBeNull();
  });
});
