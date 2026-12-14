/**
 * A fresh in-memory Postgres (PGlite) per call, with the U1, U3 and U2 migrations
 * applied in order through the same list and function the server uses.
 */
import { PGlite } from '@electric-sql/pglite';
// eslint-disable-next-line no-restricted-imports -- test-only: apply U1+U3+U2 migrations the way the server does (plan Step 2)
import { applyMigrationDirs, sourceMigrationDirs } from '../../../../apps/web/server/migrations';
import type { Database, Queryable, QueryResult } from '../../server/db/queryable';

interface PgliteLike {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; affectedRows?: number }>;
  exec(sql: string): Promise<Array<{ rows: unknown[]; affectedRows?: number }>>;
}

/** Same small Database shape as the server's `pg` wrapper. */
function adapt(target: PgliteLike): Queryable {
  return {
    async query<R = Record<string, unknown>>(
      sql: string,
      params?: readonly unknown[],
    ): Promise<QueryResult<R>> {
      if (params === undefined || params.length === 0) {
        const results = await target.exec(sql);
        const last = results[results.length - 1];
        const rows = (last?.rows ?? []) as R[];
        return { rows, rowCount: last?.affectedRows || rows.length };
      }
      const result = await target.query<R>(sql, [...params]);
      return { rows: result.rows, rowCount: result.affectedRows || result.rows.length };
    },
  };
}

export interface TestDatabase extends Database {
  readonly pglite: PGlite;
}

export async function createTestDatabase(
  options: { migrate?: boolean } = {},
): Promise<TestDatabase> {
  const pglite = await PGlite.create();
  const base = adapt(pglite);
  const db: TestDatabase = {
    pglite,
    query: base.query,
    transaction: (fn) => pglite.transaction((tx) => fn(adapt(tx))),
    close: () => pglite.close(),
  };
  if (options.migrate !== false) {
    const result = await applyMigrationDirs(db, sourceMigrationDirs());
    if (!result.ok) throw new Error(`test migrations failed: ${result.error.message}`);
  }
  return db;
}

export { applyMigrationDirs, sourceMigrationDirs };

/** A database whose every call fails, for "store unreachable" cases. */
export function createFailingDatabase(): Database {
  const fail = async (): Promise<never> => {
    throw Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
  };
  return { query: fail, transaction: fail, close: async () => undefined };
}
