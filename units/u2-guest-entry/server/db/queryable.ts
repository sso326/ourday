/**
 * U2's database access shape: query and transaction only. Same shape as U1's and
 * U3's, kept here so U2 never imports another Unit (team.md Way of Working).
 * apps/web passes the one `pg` pool every Unit shares; tests pass PGlite.
 */
export interface QueryResult<R> {
  readonly rows: R[];
  readonly rowCount: number;
}

export interface Queryable {
  /** A query without parameters may contain several statements. */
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

/** A timestamptz column as a Date (pg and PGlite both return Date; strings are parsed). */
export function toDateOrNull(value: unknown): Date | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value : new Date(String(value));
}
