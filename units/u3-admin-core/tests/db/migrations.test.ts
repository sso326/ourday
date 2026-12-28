// U3 migration 0002: five additive tables, constraints, idempotent re-run, U1 untouched.
// 0002 gained deletion_record.steps_skipped on 2026-12-11 (U3 gate); it was never merged
// or deployed, so the file was edited instead of adding 0003.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyMigrationDirs, sourceMigrationDirs } from '../support/app-migrations';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

const U3_TABLES = [
  'admin_account',
  'admin_login_throttle',
  'admin_session',
  'deletion_record',
  'garden_settings',
];

async function tables(db: TestDatabase): Promise<string[]> {
  const r = await db.query<{ table_name: string }>(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name",
  );
  return r.rows.map((row) => row.table_name);
}

async function columns(db: TestDatabase, table: string): Promise<string[]> {
  const r = await db.query<{ column_name: string }>(
    'SELECT column_name FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position',
    [table],
  );
  return r.rows.map((row) => row.column_name);
}

async function insertAccount(db: TestDatabase, id: string, key: string): Promise<void> {
  await db.query(
    `INSERT INTO admin_account (admin_id, login_id, login_id_key, display_name, password_hash, password_changed_at, created_at)
     VALUES ($1, $2, $2, '이름', 'hash', now(), now())`,
    [id, key],
  );
}

describe('U3 migration 0002_u3_admin_core', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await createTestDatabase();
  });
  afterEach(async () => {
    await db.close();
  });

  it('creates the five U3 tables with the planned columns', async () => {
    const all = await tables(db);
    for (const t of U3_TABLES) expect(all).toContain(t);
    expect(await columns(db, 'admin_account')).toEqual([
      'admin_id',
      'login_id',
      'login_id_key',
      'display_name',
      'password_hash',
      'password_changed_at',
      'created_at',
    ]);
    expect(await columns(db, 'admin_session')).toEqual([
      'session_id',
      'admin_id',
      'secret_hash',
      'created_at',
      'expires_at',
      'revoked_at',
    ]);
    expect(await columns(db, 'admin_login_throttle')).toEqual([
      'login_id_key',
      'failed_count',
      'last_failed_at',
      'locked_until',
    ]);
    expect(await columns(db, 'garden_settings')).toEqual([
      'settings_id',
      'mode',
      'photo_uploads_open',
      'mode_changed_at',
      'mode_changed_by',
      'undoable_until',
      'undo_snapshot',
      'festival_ended_at',
      'version',
    ]);
    expect(await columns(db, 'deletion_record')).toEqual([
      'deletion_id',
      'scope',
      'subject_guest_id',
      'requested_on',
      'started_at',
      'completed_at',
      'steps_done',
      'steps_skipped',
      'failed_step',
      'performed_by',
      'over_seven_days',
    ]);
  });

  it('gives deletion_record.steps_skipped a not-null text[] that defaults to empty (BR4.2)', async () => {
    const column = await db.query<{ data_type: string; is_nullable: string }>(
      `SELECT data_type, is_nullable FROM information_schema.columns
        WHERE table_name = 'deletion_record' AND column_name = 'steps_skipped'`,
    );
    expect(column.rows[0]).toEqual({ data_type: 'ARRAY', is_nullable: 'NO' });
    await db.query(
      "INSERT INTO deletion_record (deletion_id, scope, subject_guest_id, started_at) VALUES ('d1', 'one', 'g1', now())",
    );
    const saved = await db.query<{ steps_skipped: string[] }>(
      "SELECT steps_skipped FROM deletion_record WHERE deletion_id = 'd1'",
    );
    expect(saved.rows[0]?.steps_skipped).toEqual([]);
    await expect(
      db.query("UPDATE deletion_record SET steps_skipped = NULL WHERE deletion_id = 'd1'"),
    ).rejects.toMatchObject({ code: '23502' });
  });

  it('re-running applies nothing and changes nothing', async () => {
    const before = await tables(db);
    const again = await applyMigrationDirs(db, sourceMigrationDirs());
    expect(again).toEqual({ ok: true, value: { applied: [] } });
    expect(await tables(db)).toEqual(before);
    const versions = await db.query<{ version: string }>(
      'SELECT version FROM schema_migrations ORDER BY version',
    );
    // The shared migration list also carries U2's additive 0003 (U2 plan Step 5),
    // U4's additive 0004 (U4 plan) and U5's additive 0005 (U5 plan Step 15).
    expect(versions.rows.map((r) => r.version)).toEqual([
      '0001_guest_identity',
      '0002_u3_admin_core',
      '0003_u2_guest_entry',
      '0004_u4_flowers_messages',
      '0005_u5_photos',
      '0006_flower_style',
      '0007_more_flower_styles',
    ]);
  });

  it('refuses a second account with the same login_id_key', async () => {
    await insertAccount(db, 'a1', 'bride');
    await expect(insertAccount(db, 'a2', 'bride')).rejects.toMatchObject({ code: '23505' });
  });

  it('allows only one garden_settings row and only the three modes', async () => {
    const insert = (id: number, mode: string) =>
      db.query(
        'INSERT INTO garden_settings (settings_id, mode, mode_changed_at) VALUES ($1, $2, now())',
        [id, mode],
      );
    await insert(1, 'normal');
    await expect(insert(1, 'normal')).rejects.toMatchObject({ code: '23505' });
    await expect(insert(2, 'normal')).rejects.toMatchObject({ code: '23514' });
    await db.query('DELETE FROM garden_settings');
    await expect(insert(1, 'party')).rejects.toMatchObject({ code: '23514' });
  });

  it('refuses two unfinished records for the same subject, but allows a finished one beside an open one', async () => {
    const insert = (id: string, scope: string, subject: string | null, completed: boolean) =>
      db.query(
        `INSERT INTO deletion_record (deletion_id, scope, subject_guest_id, started_at, completed_at)
         VALUES ($1, $2, $3, now(), CASE WHEN $4::boolean THEN now() ELSE NULL END)`,
        [id, scope, subject, completed],
      );
    await insert('d1', 'one', 'g1', false);
    await expect(insert('d2', 'one', 'g1', false)).rejects.toMatchObject({ code: '23505' });
    await insert('d3', 'one', 'g1', true);
    await insert('d4', 'one', 'g2', false);
    await insert('d5', 'all', null, false);
    await expect(insert('d6', 'all', null, false)).rejects.toMatchObject({ code: '23505' });
    await expect(insert('d7', 'some', null, false)).rejects.toMatchObject({ code: '23514' });
  });

  it('leaves the U1 tables as they were', async () => {
    const all = await tables(db);
    for (const t of ['guest', 'guest_credential', 'recovery_lockout', 'registration_throttle']) {
      expect(all).toContain(t);
    }
    expect(await columns(db, 'guest')).toEqual([
      'guest_id',
      'nickname',
      'nickname_key',
      'avatar',
      'created_at',
      'registration_key_hash',
      'registration_key_expires_at',
      'access_blocked_at',
    ]);
  });
});
