/**
 * Small database access shape: query and transaction only.
 * Production uses `pg` against Neon Postgres; tests build the same shape on PGlite
 * (tests/support/test-db.ts).
 */
import pg from 'pg';

export interface QueryResult<R> {
  readonly rows: R[];
  readonly rowCount: number;
}

export interface Queryable {
  /** A query without parameters may contain several statements (used by migrations). */
  query<R = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<QueryResult<R>>;
}

export interface Database extends Queryable {
  /** Runs `fn` in one transaction; rolls back and rethrows if `fn` throws. */
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export interface DbLogger {
  warn(obj: object, msg?: string): void;
}

/** SQLSTATE 23505. When `constraint` is given, it must match too. */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const e = error as { code?: unknown; constraint?: unknown };
  return e.code === '23505' && (constraint === undefined || e.constraint === constraint);
}

/** Errors that mean "could not reach the database", worth one retry (Neon may be waking up). */
function isConnectionError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const e = error as { code?: unknown; message?: unknown };
  const code = typeof e.code === 'string' ? e.code : '';
  if (
    [
      'ECONNREFUSED',
      'ECONNRESET',
      'ETIMEDOUT',
      'EPIPE',
      '57P01',
      '57P03',
      '08006',
      '08001',
    ].includes(code)
  ) {
    return true;
  }
  const message = typeof e.message === 'string' ? e.message : '';
  return /timeout exceeded when trying to connect|Connection terminated/i.test(message);
}

function isLoopbackHost(connectionString: string): boolean {
  try {
    const host = new URL(connectionString).hostname;
    return host === '127.0.0.1' || host === 'localhost' || host === '[::1]';
  } catch {
    return false;
  }
}

/**
 * pg resolves a query with several statements (a migration file) to an array of
 * results, one per statement. The last statement's result stands for the query,
 * as in psql. An empty array (only comments) is an empty result.
 */
export function toQueryResult<R>(r: pg.QueryResult | pg.QueryResult[]): QueryResult<R> {
  const last = Array.isArray(r) ? r[r.length - 1] : r;
  if (last === undefined) return { rows: [], rowCount: 0 };
  const rows = (last.rows ?? []) as R[];
  return { rows, rowCount: last.rowCount ?? rows.length };
}

export interface PgDatabaseOptions {
  connectionString: string;
  logger?: DbLogger;
  /** Pool size. Neon's pooled endpoint handles fan-out. */
  max?: number;
}

/**
 * pg Pool with TLS required (Neon), 10 s connection timeout, and one retry when
 * the first connection fails (Neon free tier sleeps when idle).
 * TLS is relaxed only for a loopback host, so a local Postgres works in development.
 */
export function createPgDatabase(options: PgDatabaseOptions): Database {
  const pool = new pg.Pool({
    connectionString: options.connectionString,
    max: options.max ?? 5,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
    ssl: isLoopbackHost(options.connectionString) ? undefined : { rejectUnauthorized: true },
  });
  pool.on('error', (error: Error & { code?: string }) => {
    // Idle client errors must not crash the process; the pool replaces the client.
    options.logger?.warn(
      { event: 'db.pool_error', code: error.code ?? 'unknown' },
      'idle client error',
    );
  });

  async function withRetry<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (!isConnectionError(error)) throw error;
      options.logger?.warn(
        { event: 'db.retry_connect' },
        'database connection failed, retrying once',
      );
      return run();
    }
  }

  const toResult = <R>(r: pg.QueryResult | pg.QueryResult[]): QueryResult<R> => toQueryResult<R>(r);

  return {
    query: <R = Record<string, unknown>>(sql: string, params?: readonly unknown[]) =>
      withRetry(async () => toResult<R>(await pool.query(sql, params ? [...params] : undefined))),

    async transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T> {
      const client = await withRetry(() => pool.connect());
      try {
        await client.query('BEGIN');
        const tx: Queryable = {
          query: async <R = Record<string, unknown>>(sql: string, params?: readonly unknown[]) =>
            toResult<R>(await client.query(sql, params ? [...params] : undefined)),
        };
        const value = await fn(tx);
        await client.query('COMMIT');
        return value;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    },

    close: () => pool.end(),
  };
}
