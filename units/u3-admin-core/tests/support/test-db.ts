import { PGlite } from '@electric-sql/pglite';
import type { Database, Queryable, QueryResult } from '../../server/db/queryable';
import { applyMigrationDirs, sourceMigrationDirs } from './app-migrations';

interface PgliteLike {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; affectedRows?: number }>;
  exec(sql: string): Promise<Array<{ rows: unknown[]; affectedRows?: number }>>;
}

/**
 * Wraps PGlite in the same small Database shape the server uses with `pg`.
 * Like `pg`, a query without parameters may hold several statements.
 */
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

/** A fresh in-memory Postgres per call, with the U1 and U3 migrations applied in order. */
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

/** A database whose every call fails, for "store unreachable" cases (BR1.4, BR2.7). */
export function createFailingDatabase(): Database {
  const fail = async (): Promise<never> => {
    throw Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
  };
  return { query: fail, transaction: fail, close: async () => undefined };
}
