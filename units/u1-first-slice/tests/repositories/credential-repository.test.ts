import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createCredentialRepository } from '../../server/identity/credential-repository';
import { createGuestRepository } from '../../server/identity/guest-repository';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

const NOW = new Date('2027-01-05T03:00:00Z');
const LATER = new Date('2027-01-05T04:00:00Z');
const AVATAR = { presetId: 'preset-1', parts: {} } as never;

async function seed(db: TestDatabase): Promise<void> {
  const guests = createGuestRepository(db);
  for (const [id, key] of [
    ['g1', 'minji'],
    ['g2', 'haneul'],
  ] as const) {
    await guests.saveNewGuest(
      {
        guestId: id,
        nickname: key,
        nicknameKey: key,
        avatar: AVATAR,
        createdAt: NOW,
        registrationKeyHash: null,
        registrationKeyExpiresAt: null,
      },
      {
        credentialId: `${id}-b`,
        guestId: id,
        kind: 'browser',
        secretHash: `${id}-hb`,
        issuedAt: NOW,
        expiresAt: null,
      },
    );
  }
  await createCredentialRepository(db).insert({
    credentialId: 'g1-r',
    guestId: 'g1',
    kind: 'recovery',
    secretHash: 'g1-hr',
    issuedAt: NOW,
    expiresAt: new Date('2028-02-27T15:00:00Z'),
  });
}

describe('CredentialRepository', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await createTestDatabase();
    await seed(db);
  });
  afterEach(async () => {
    await db.close();
  });

  it('finds a credential by hash with its guest, and nothing for an unknown hash', async () => {
    const repo = createCredentialRepository(db);
    const found = await repo.findBySecretHash('g1-hr');
    expect(found?.credential).toMatchObject({
      credentialId: 'g1-r',
      kind: 'recovery',
      revokedAt: null,
    });
    expect(found?.credential.expiresAt?.toISOString()).toBe('2028-02-27T15:00:00.000Z');
    expect(found?.guest.guestId).toBe('g1');
    expect(await repo.findBySecretHash('nope')).toBeNull();
  });

  it('BR6.1 revokes one guest only, counts only newly revoked rows, and can filter by kind', async () => {
    const repo = createCredentialRepository(db);
    expect(await repo.revokeForGuest('g1', LATER, 'recovery')).toBe(1);
    expect(await repo.revokeForGuest('g1', LATER)).toBe(1);
    expect(await repo.revokeForGuest('g1', LATER)).toBe(0);
    expect((await repo.findBySecretHash('g2-hb'))?.credential.revokedAt).toBeNull();
    expect((await repo.findBySecretHash('g1-hb'))?.credential.revokedAt?.toISOString()).toBe(
      LATER.toISOString(),
    );
  });

  it('revokes and deletes everything for "delete all"', async () => {
    const repo = createCredentialRepository(db);
    expect(await repo.revokeAll(LATER)).toBe(3);
    expect(await repo.revokeAll(LATER)).toBe(0);
    expect(await repo.deleteForGuest('g1')).toBe(2);
    expect(await repo.deleteAll()).toBe(1);
  });

  it('deletes recovery lockout rows (shape owned by U1, rules by U2)', async () => {
    await db.query(
      `INSERT INTO recovery_lockout (lock_key, failed_count) VALUES ('k1', 2), ('k2', 0)`,
    );
    const repo = createCredentialRepository(db);
    expect(await repo.deleteAllRecoveryLockouts()).toBe(2);
    expect(await repo.deleteAllRecoveryLockouts()).toBe(0);
  });
});
