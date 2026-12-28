// U2 migration 0003: recovery_lockout.updated_at, additive and safe to re-run (plan Step 5).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  applyMigrationDirs,
  createTestDatabase,
  sourceMigrationDirs,
  type TestDatabase,
} from '../support/test-db';

const MIGRATION_PATH = fileURLToPath(
  new URL('../../server/db/migrations/0003_u2_guest_entry.sql', import.meta.url),
);
const MIGRATION_SQL = readFileSync(MIGRATION_PATH, 'utf8');

async function lockoutColumns(db: TestDatabase) {
  const result = await db.query<{ column_name: string; is_nullable: string; data_type: string }>(
    `SELECT column_name, is_nullable, data_type FROM information_schema.columns
      WHERE table_name = 'recovery_lockout' ORDER BY ordinal_position`,
    [],
  );
  return result.rows;
}

describe('U2 migration 0003_u2_guest_entry', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = await createTestDatabase({ migrate: false });
  });
  afterEach(async () => {
    await db.close();
  });

  it('adds updated_at (timestamptz, not null) and is applied after U1 and U3', async () => {
    const result = await applyMigrationDirs(db, sourceMigrationDirs());
    expect(result).toEqual({
      ok: true,
      value: {
        applied: [
          '0001_guest_identity',
          '0002_u3_admin_core',
          '0003_u2_guest_entry',
          '0004_u4_flowers_messages',
          '0005_u5_photos',
          '0006_flower_style',
      '0007_more_flower_styles',
        ],
      },
    });
    expect(await lockoutColumns(db)).toEqual([
      { column_name: 'lock_key', is_nullable: 'NO', data_type: 'text' },
      { column_name: 'failed_count', is_nullable: 'NO', data_type: 'integer' },
      { column_name: 'locked_until', is_nullable: 'YES', data_type: 'timestamp with time zone' },
      { column_name: 'updated_at', is_nullable: 'NO', data_type: 'timestamp with time zone' },
    ]);
  });

  it('fills the new column for rows that existed before', async () => {
    const [u1, u3] = sourceMigrationDirs();
    await applyMigrationDirs(db, [u1 as string, u3 as string]);
    await db.query(
      `INSERT INTO recovery_lockout (lock_key, failed_count) VALUES ('old-key', 2)`,
      [],
    );
    await applyMigrationDirs(db, sourceMigrationDirs());
    const row = await db.query<{ failed_count: number; updated_at: Date | null }>(
      `SELECT failed_count, updated_at FROM recovery_lockout WHERE lock_key = 'old-key'`,
      [],
    );
    expect(row.rows[0]?.failed_count).toBe(2);
    expect(row.rows[0]?.updated_at).toBeInstanceOf(Date);
  });

  it('is safe to apply twice, through the runner and as raw SQL', async () => {
    await applyMigrationDirs(db, sourceMigrationDirs());
    expect(await applyMigrationDirs(db, sourceMigrationDirs())).toEqual({
      ok: true,
      value: { applied: [] },
    });
    await db.query(MIGRATION_SQL);
    expect((await lockoutColumns(db)).map((c) => c.column_name)).toEqual([
      'lock_key',
      'failed_count',
      'locked_until',
      'updated_at',
    ]);
  });

  it('only adds: no DROP, no RENAME, no column type change', () => {
    const code = MIGRATION_SQL.split('\n')
      .filter((line) => !line.trim().startsWith('--'))
      .join('\n');
    expect(code).not.toMatch(/\bDROP\b/i);
    expect(code).not.toMatch(/\bRENAME\b/i);
    expect(code).not.toMatch(/\bALTER\s+COLUMN\b/i);
    expect(code).not.toMatch(/\bTRUNCATE\b|\bDELETE\b/i);
  });
});
