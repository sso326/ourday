// U4 migration 0004: two additive tables, constraints, cascade, idempotent re-run,
// U1 and U3 tables untouched (plan Step 12).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyMigrationDirs, sourceMigrationDirs } from '../support/app-migrations';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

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

const insertFlower = (db: TestDatabase, id: string, guest: string, spot: string) =>
  db.query(
    'INSERT INTO flower (flower_id, guest_id, spot_id, planted_at) VALUES ($1, $2, $3, now())',
    [id, guest, spot],
  );

const insertMessage = (db: TestDatabase, id: string, flower: string, extra = '') =>
  db.query(
    `INSERT INTO flower_message (message_id, flower_id, text, created_at, updated_at${extra ? ', hidden_at' : ''})
     VALUES ($1, $2, '글', now(), now()${extra ? ', now()' : ''})`,
    [id, flower],
  );

describe('U4 migration 0004_u4_flowers_messages', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await createTestDatabase();
  });
  afterEach(async () => {
    await db.close();
  });

  it('creates flower and flower_message with the planned columns', async () => {
    const all = await tables(db);
    expect(all).toContain('flower');
    expect(all).toContain('flower_message');
    expect(await columns(db, 'flower')).toEqual([
      'flower_id',
      'guest_id',
      'spot_id',
      'planted_at',
      'flower_style',
    ]);
    expect(await columns(db, 'flower_message')).toEqual([
      'message_id',
      'flower_id',
      'text',
      'hidden',
      'hidden_at',
      'hidden_by',
      'created_at',
      'updated_at',
    ]);
  });

  it('re-running applies nothing; 0004 is recorded after the U1 and U3 files', async () => {
    const before = await tables(db);
    const again = await applyMigrationDirs(db, sourceMigrationDirs());
    expect(again).toEqual({ ok: true, value: { applied: [] } });
    expect(await tables(db)).toEqual(before);
    const versions = await db.query<{ version: string }>(
      'SELECT version FROM schema_migrations ORDER BY version',
    );
    expect(versions.rows.map((r) => r.version)).toContain('0004_u4_flowers_messages');
  });

  it('refuses a second flower for the same guest and a second flower on the same spot', async () => {
    await insertFlower(db, 'f1', 'g1', 't17-10');
    await expect(insertFlower(db, 'f2', 'g1', 't16-10')).rejects.toMatchObject({
      code: '23505',
      constraint: 'flower_guest_id_unique',
    });
    await expect(insertFlower(db, 'f3', 'g2', 't17-10')).rejects.toMatchObject({
      code: '23505',
      constraint: 'flower_spot_id_unique',
    });
  });

  it('refuses a second message for one flower, and a message for no flower', async () => {
    await insertFlower(db, 'f1', 'g1', 't17-10');
    await insertMessage(db, 'm1', 'f1');
    await expect(insertMessage(db, 'm2', 'f1')).rejects.toMatchObject({ code: '23505' });
    await expect(insertMessage(db, 'm3', 'no-flower')).rejects.toMatchObject({ code: '23503' });
  });

  it('removes the message with its flower (on delete cascade)', async () => {
    await insertFlower(db, 'f1', 'g1', 't17-10');
    await insertMessage(db, 'm1', 'f1');
    await db.query("DELETE FROM flower WHERE flower_id = 'f1'");
    const left = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM flower_message');
    expect(left.rows[0]?.n).toBe(0);
  });

  it('refuses hidden_at or hidden_by on a message that is not hidden', async () => {
    await insertFlower(db, 'f1', 'g1', 't17-10');
    await expect(insertMessage(db, 'm1', 'f1', 'hidden_at')).rejects.toMatchObject({
      code: '23514',
    });
    await insertMessage(db, 'm1', 'f1');
    await db.query(
      "UPDATE flower_message SET hidden = true, hidden_at = now(), hidden_by = 'a1' WHERE message_id = 'm1'",
    );
    await expect(
      db.query("UPDATE flower_message SET hidden = false WHERE message_id = 'm1'"),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('accepts all eighteen flower styles and legacy NULL, rejecting unknown styles', async () => {
    await insertFlower(db, 'f-new', 'g-new', 's-new');
    const { FLOWER_STYLES } = await import('@contracts/flower-style');
    for (const style of FLOWER_STYLES) {
      await db.query('UPDATE flower SET flower_style = $1 WHERE flower_id = $2', [style, 'f-new']);
    }
    await db.query("UPDATE flower SET flower_style = NULL WHERE flower_id = 'f-new'");
    await expect(db.query("UPDATE flower SET flower_style = 'unknown' WHERE flower_id = 'f-new'")).rejects.toMatchObject({ code: '23514' });
  });

  it('leaves the U1 and U3 tables in place, with no foreign key from U4 to them', async () => {
    const all = await tables(db);
    for (const t of ['guest', 'guest_credential', 'admin_account', 'deletion_record']) {
      expect(all).toContain(t);
    }
    const fks = await db.query<{ table_name: string; foreign_table: string }>(
      `SELECT tc.table_name, ccu.table_name AS foreign_table
         FROM information_schema.table_constraints tc
         JOIN information_schema.constraint_column_usage ccu USING (constraint_name)
        WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_name IN ('flower', 'flower_message')`,
    );
    expect(fks.rows).toEqual([{ table_name: 'flower_message', foreign_table: 'flower' }]);
  });
});
