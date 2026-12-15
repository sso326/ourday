// U5 migration 0005: one additive table, its constraints and indexes, idempotent re-run,
// U1 to U4 tables untouched (plan Step 9).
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

async function indexes(db: TestDatabase): Promise<string[]> {
  const r = await db.query<{ indexname: string }>(
    "SELECT indexname FROM pg_indexes WHERE tablename = 'photo' ORDER BY indexname",
  );
  return r.rows.map((row) => row.indexname);
}

let counter = 0;
interface Row {
  photo_id?: string;
  guest_id?: string;
  upload_key?: string;
  status?: string;
  width?: number;
  approved_at?: string | null;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
}

function insert(db: TestDatabase, row: Row = {}) {
  counter += 1;
  return db.query(
    `INSERT INTO photo (photo_id, guest_id, upload_key, status, consented_at, uploaded_at,
                        width, height, byte_size, reviewed_at, reviewed_by, approved_at)
     VALUES ($1, $2, $3, $4, now(), now(), $5, 100, 1000, $6, $7, $8)`,
    [
      row.photo_id ?? `photo-${counter}`,
      row.guest_id ?? 'guest-1',
      row.upload_key ?? `upload-key-${counter}-0123456789`,
      row.status ?? 'pending',
      row.width ?? 100,
      row.reviewed_at ?? null,
      row.reviewed_by ?? null,
      row.approved_at ?? null,
    ],
  );
}

describe('U5 migration 0005_u5_photos', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await createTestDatabase();
  });
  afterEach(async () => {
    await db.close();
  });

  it('creates photo with the planned columns and three indexes', async () => {
    expect(await tables(db)).toContain('photo');
    expect(await columns(db, 'photo')).toEqual([
      'photo_id',
      'guest_id',
      'upload_key',
      'status',
      'consented_at',
      'uploaded_at',
      'width',
      'height',
      'byte_size',
      'reviewed_at',
      'reviewed_by',
      'approved_at',
    ]);
    expect(await indexes(db)).toEqual(
      expect.arrayContaining([
        'photo_guest_id_idx',
        'photo_status_approved_at_idx',
        'photo_status_uploaded_at_idx',
      ]),
    );
  });

  it('applies nothing new when run again', async () => {
    const again = await applyMigrationDirs(db, sourceMigrationDirs());
    expect(again).toEqual({ ok: true, value: { applied: [] } });
  });

  it('defaults status to pending and accepts a valid row', async () => {
    await db.query(
      `INSERT INTO photo (photo_id, guest_id, upload_key, consented_at, uploaded_at, width, height, byte_size)
       VALUES ('p-default', 'g', 'upload-key-default-01', now(), now(), 10, 10, 1)`,
    );
    const r = await db.query<{ status: string }>(
      "SELECT status FROM photo WHERE photo_id = 'p-default'",
    );
    expect(r.rows[0]?.status).toBe('pending');
  });

  it('refuses a second row with the same guest and upload key, but not for another guest', async () => {
    await insert(db, { guest_id: 'g1', upload_key: 'same-upload-key-0001' });
    await expect(
      insert(db, { guest_id: 'g1', upload_key: 'same-upload-key-0001' }),
    ).rejects.toThrow();
    await expect(
      insert(db, { guest_id: 'g2', upload_key: 'same-upload-key-0001' }),
    ).resolves.toBeDefined();
  });

  it('refuses an unknown status and an upload key outside 16 to 64 characters', async () => {
    await expect(insert(db, { status: 'hidden' })).rejects.toThrow();
    await expect(insert(db, { upload_key: 'short' })).rejects.toThrow();
    await expect(insert(db, { upload_key: 'x'.repeat(65) })).rejects.toThrow();
  });

  it('refuses approved_at unless approved, and a pending photo with review fields', async () => {
    await expect(
      insert(db, {
        status: 'rejected',
        approved_at: '2027-01-05T00:00:00Z',
        reviewed_at: '2027-01-05T00:00:00Z',
        reviewed_by: 'a',
      }),
    ).rejects.toThrow();
    await expect(
      insert(db, {
        status: 'approved',
        approved_at: null,
        reviewed_at: '2027-01-05T00:00:00Z',
        reviewed_by: 'a',
      }),
    ).rejects.toThrow();
    await expect(
      insert(db, { status: 'pending', reviewed_at: '2027-01-05T00:00:00Z', reviewed_by: 'a' }),
    ).rejects.toThrow();
    await expect(
      insert(db, {
        status: 'approved',
        approved_at: '2027-01-05T00:00:00Z',
        reviewed_at: '2027-01-05T00:00:00Z',
        reviewed_by: 'a',
      }),
    ).resolves.toBeDefined();
  });

  it('refuses a width of 1601 px (BR3.2)', async () => {
    await expect(insert(db, { width: 1601 })).rejects.toThrow();
    await expect(insert(db, { width: 1600 })).resolves.toBeDefined();
  });

  it('leaves the U1 to U4 tables in place', async () => {
    const all = await tables(db);
    for (const table of ['guest', 'flower', 'flower_message', 'schema_migrations'])
      expect(all).toContain(table);
  });
});
