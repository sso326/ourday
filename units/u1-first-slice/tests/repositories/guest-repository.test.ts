import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createCredentialRepository,
  type NewCredential,
} from '../../server/identity/credential-repository';
import { createGuestRepository, type NewGuest } from '../../server/identity/guest-repository';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

const NOW = new Date('2027-01-05T03:00:00Z');
const AVATAR = {
  presetId: 'preset-1',
  parts: {
    skinTone: 'skin-1',
    hairStyle: 'hair-short',
    hairColor: 'hair-dark-brown',
    outfit: 'outfit-suit',
    outfitColor: 'outfit-forest',
    accessory: 'none',
  },
};

function guest(id: string, key: string, extra: Partial<NewGuest> = {}): NewGuest {
  return {
    guestId: id,
    nickname: key,
    nicknameKey: key,
    avatar: AVATAR,
    createdAt: NOW,
    registrationKeyHash: null,
    registrationKeyExpiresAt: null,
    ...extra,
  };
}

function credential(id: string, guestId: string, hash: string): NewCredential {
  return {
    credentialId: id,
    guestId,
    kind: 'browser',
    secretHash: hash,
    issuedAt: NOW,
    expiresAt: null,
  };
}

describe('GuestRepository', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await createTestDatabase();
  });
  afterEach(async () => {
    await db.close();
  });

  it('BR4.1 saves the guest and its first credential together', async () => {
    const repo = createGuestRepository(db);
    expect(await repo.saveNewGuest(guest('g1', 'minji'), credential('c1', 'g1', 'h1'))).toBe(
      'created',
    );

    const found = await createCredentialRepository(db).findBySecretHash('h1');
    expect(found?.guest).toMatchObject({
      guestId: 'g1',
      nickname: 'minji',
      avatar: AVATAR,
      accessBlockedAt: null,
    });
    expect(found?.guest.createdAt.toISOString()).toBe(NOW.toISOString());
  });

  it('BR2.3 reports a taken nickname key as a value and leaves no credential behind', async () => {
    const repo = createGuestRepository(db);
    await repo.saveNewGuest(guest('g1', 'minji'), credential('c1', 'g1', 'h1'));

    expect(await repo.saveNewGuest(guest('g2', 'minji'), credential('c2', 'g2', 'h2'))).toBe(
      'nickname_taken',
    );
    expect(await createCredentialRepository(db).findBySecretHash('h2')).toBeNull();
    expect((await repo.listAll()).map((g) => g.guestId)).toEqual(['g1']);
  });

  it('BR2.3 lets exactly one of two parallel saves with the same key win', async () => {
    const repo = createGuestRepository(db);
    const outcomes = await Promise.all([
      repo.saveNewGuest(guest('g1', 'minji'), credential('c1', 'g1', 'h1')),
      repo.saveNewGuest(guest('g2', 'minji'), credential('c2', 'g2', 'h2')),
    ]);
    expect([...outcomes].sort()).toEqual(['created', 'nickname_taken']);
  });

  it('rolls back the guest when the credential cannot be saved', async () => {
    const repo = createGuestRepository(db);
    await repo.saveNewGuest(guest('g1', 'minji'), credential('c1', 'g1', 'h1'));

    await expect(
      repo.saveNewGuest(guest('g2', 'haneul'), credential('c2', 'g2', 'h1')),
    ).rejects.toMatchObject({
      code: '23505',
    });
    expect(await repo.getById('g2')).toBeNull();
  });

  it('BR4.3 finds a retry candidate only within 10 minutes, with the same nickname, and not blocked', async () => {
    const repo = createGuestRepository(db);
    const expires = new Date(NOW.getTime() + 10 * 60_000);
    await repo.saveNewGuest(
      guest('g1', 'minji', { registrationKeyHash: 'rk1', registrationKeyExpiresAt: expires }),
      credential('c1', 'g1', 'h1'),
    );

    expect((await repo.findRetryCandidate('rk1', 'minji', NOW))?.guestId).toBe('g1');
    expect(await repo.findRetryCandidate('rk1', 'haneul', NOW)).toBeNull();
    expect(await repo.findRetryCandidate('rk2', 'minji', NOW)).toBeNull();
    expect(await repo.findRetryCandidate('rk1', 'minji', expires)).toBeNull();

    await repo.markAccessBlocked('g1', NOW);
    expect(await repo.findRetryCandidate('rk1', 'minji', NOW)).toBeNull();
  });

  it('clears registration keys whose 10 minutes have passed', async () => {
    const repo = createGuestRepository(db);
    const expires = new Date(NOW.getTime() + 10 * 60_000);
    await repo.saveNewGuest(
      guest('g1', 'minji', { registrationKeyHash: 'rk1', registrationKeyExpiresAt: expires }),
      credential('c1', 'g1', 'h1'),
    );
    expect(await repo.clearExpiredRegistrationKeys(NOW)).toBe(0);
    expect(await repo.clearExpiredRegistrationKeys(expires)).toBe(1);
    const row = await db.query<{ registration_key_hash: string | null }>(
      `SELECT registration_key_hash FROM guest WHERE guest_id = 'g1'`,
    );
    expect(row.rows[0]?.registration_key_hash).toBeNull();
  });

  it('BR2.4 returns which candidate keys are taken in one query', async () => {
    const repo = createGuestRepository(db);
    await repo.saveNewGuest(guest('g1', 'minji2'), credential('c1', 'g1', 'h1'));
    expect(await repo.findTakenNicknameKeys(['minji2', 'minji3'])).toEqual(new Set(['minji2']));
    expect(await repo.findTakenNicknameKeys([])).toEqual(new Set());
  });

  it('marks access blocked once and deletes guests', async () => {
    const repo = createGuestRepository(db);
    await repo.saveNewGuest(guest('g1', 'minji'), credential('c1', 'g1', 'h1'));
    await repo.saveNewGuest(guest('g2', 'haneul'), credential('c2', 'g2', 'h2'));

    expect(await repo.markAccessBlocked('g1', NOW)).toBe(1);
    expect(await repo.markAccessBlocked('g1', NOW)).toBe(0);
    expect(await repo.markAllAccessBlocked(NOW)).toBe(1);

    const credentials = createCredentialRepository(db);
    await credentials.deleteAll();
    expect(await repo.deleteGuest('g1')).toBe(1);
    expect(await repo.deleteAll()).toBe(1);
    expect(await repo.listAll()).toEqual([]);
  });
});
