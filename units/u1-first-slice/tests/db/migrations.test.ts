import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isUniqueViolation } from '../../server/db/database';
import { applyMigrations, defaultMigrationsDir } from '../../server/db/migrate';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

const AVATAR = JSON.stringify({ presetId: 'preset-1', parts: {} });

async function insertGuest(db: TestDatabase, id: string, key: string): Promise<void> {
  await db.query(
    `INSERT INTO guest (guest_id, nickname, nickname_key, avatar, created_at)
     VALUES ($1, $2, $3, $4::jsonb, now())`,
    [id, key, key, AVATAR],
  );
}

async function insertCredential(
  db: TestDatabase,
  id: string,
  guestId: string,
  hash: string,
): Promise<void> {
  await db.query(
    `INSERT INTO guest_credential (credential_id, guest_id, kind, secret_hash, issued_at)
     VALUES ($1, $2, 'browser', $3, now())`,
    [id, guestId, hash],
  );
}

describe('0001_guest_identity migration', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await createTestDatabase();
  });
  afterEach(async () => {
    await db.close();
  });

  it('creates the four tables and records the version; a second run applies nothing', async () => {
    const tables = await db.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`,
    );
    expect(tables.rows.map((r) => r.table_name)).toEqual([
      'guest',
      'guest_credential',
      'recovery_lockout',
      'registration_throttle',
      'schema_migrations',
    ]);

    const again = await applyMigrations(db, defaultMigrationsDir());
    expect(again).toEqual({ ok: true, value: { applied: [] } });
    const versions = await db.query<{ version: string }>('SELECT version FROM schema_migrations');
    expect(versions.rows.map((r) => r.version)).toEqual(['0001_guest_identity']);
  });

  it('allows a nickname key only once (BR2.3)', async () => {
    await insertGuest(db, 'g1', 'minji');
    const duplicate = insertGuest(db, 'g2', 'minji');

    await expect(duplicate).rejects.toSatisfy((e: unknown) =>
      isUniqueViolation(e, 'guest_nickname_key_unique'),
    );
  });

  it('allows a secret hash only once and only the browser/recovery kinds', async () => {
    await insertGuest(db, 'g1', 'minji');
    await insertCredential(db, 'c1', 'g1', 'hash-1');

    await expect(insertCredential(db, 'c2', 'g1', 'hash-1')).rejects.toSatisfy((e: unknown) =>
      isUniqueViolation(e, 'guest_credential_secret_hash_unique'),
    );
    await expect(
      db.query(
        `INSERT INTO guest_credential (credential_id, guest_id, kind, secret_hash, issued_at)
         VALUES ('c3', 'g1', 'admin', 'hash-3', now())`,
      ),
    ).rejects.toThrow();
  });

  it('refuses to delete a guest that still has credentials, so none can be left behind (BR6.3)', async () => {
    await insertGuest(db, 'g1', 'minji');
    await insertCredential(db, 'c1', 'g1', 'hash-1');

    await expect(db.query(`DELETE FROM guest WHERE guest_id = 'g1'`)).rejects.toMatchObject({
      code: '23503',
    });

    await db.query(`DELETE FROM guest_credential WHERE guest_id = 'g1'`);
    const removed = await db.query(`DELETE FROM guest WHERE guest_id = 'g1'`);
    expect(removed.rowCount).toBe(1);
  });

  it('reports a missing migrations directory as an error result', async () => {
    const result = await applyMigrations(db, defaultMigrationsDir() + '-missing');
    expect(result).toMatchObject({ ok: false, error: { code: 'MIGRATIONS_NOT_FOUND' } });
  });
});
