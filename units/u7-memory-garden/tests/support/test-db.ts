import { PGlite } from '@electric-sql/pglite';
import type { ComposeOptions } from './app-composition';
import { applyMigrationDirs, sourceMigrationDirs } from './app-migrations';

/** The small database shape the server uses with `pg` (U7 itself stores nothing). */
type Database = ComposeOptions['db'];
type Queryable = Pick<Database, 'query'>;

interface PgliteLike {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; affectedRows?: number }>;
  exec(sql: string): Promise<Array<{ rows: unknown[]; affectedRows?: number }>>;
}

/** Wraps PGlite like `pg`: a query without parameters may hold several statements. */
function adapt(target: PgliteLike): Queryable {
  return {
    async query<R = Record<string, unknown>>(sql: string, params?: readonly unknown[]) {
      if (params === undefined || params.length === 0) {
        const results = await target.exec(sql);
        const last = results[results.length - 1];
        const rows = (last?.rows ?? []) as R[];
        return { rows, rowCount: last?.affectedRows || rows.length };
      }
      const result = await target.query<R>(sql, [...params]);
      return { rows: result.rows, rowCount: result.affectedRows || result.rows.length };
    },
  } as Queryable;
}

export type TestDatabase = Database & { readonly pglite: PGlite };

/** A fresh in-memory Postgres per call, with every Unit's migrations (U1 to U5) applied. */
export async function createTestDatabase(): Promise<TestDatabase> {
  const pglite = await PGlite.create();
  const base = adapt(pglite);
  const db = {
    pglite,
    query: base.query,
    transaction: (fn: (tx: Queryable) => Promise<unknown>) =>
      pglite.transaction((tx) => fn(adapt(tx))),
    close: () => pglite.close(),
  } as unknown as TestDatabase;
  const result = await applyMigrationDirs(db, sourceMigrationDirs());
  if (!result.ok) throw new Error(`test migrations failed: ${result.error.message}`);
  return db;
}

/** The tables "delete everything" must leave empty (AC7.3.2, BR4.7). */
export const GUEST_TABLES = [
  'guest',
  'guest_credential',
  'recovery_lockout',
  'registration_throttle',
  'flower',
  'flower_message',
  'photo',
] as const;

/** Row count of each guest table, read straight from the test database. */
export async function guestTableCounts(db: Queryable): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const table of GUEST_TABLES) {
    const result = await db.query<{ n: number | string }>(
      `SELECT count(*)::int AS n FROM ${table} WHERE $1::int = 1`,
      [1],
    );
    counts[table] = Number(result.rows[0]?.n ?? -1);
  }
  return counts;
}

/** Row count of U3's deletion records (they stay: no personal data, U3 BR4.6). */
export async function deletionRecordCount(db: Queryable): Promise<number> {
  const result = await db.query<{ n: number | string }>(
    'SELECT count(*)::int AS n FROM deletion_record WHERE $1::int = 1',
    [1],
  );
  return Number(result.rows[0]?.n ?? -1);
}
