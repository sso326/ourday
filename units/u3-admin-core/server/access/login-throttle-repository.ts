/**
 * AdminLoginThrottle storage (entities.md, BR1.2). Failures are counted in one
 * statement (INSERT ... ON CONFLICT ... RETURNING) so concurrent failures for the
 * same login id are each counted. The decision rule is the same as
 * domain/login-throttle.ts; the policy numbers are passed in from there.
 *
 * The table is capped: when a failure makes a new record and the count goes over
 * policy.maxRows, the records with the oldest lastFailedAt (never the new one)
 * are removed until maxRows are left (BR1.2).
 */
import { toDateOrNull, type Queryable } from '../db/queryable';

export interface LoginThrottleRow {
  readonly loginIdKey: string;
  readonly failedCount: number;
  readonly lastFailedAt: Date | null;
  readonly lockedUntil: Date | null;
}

export interface ThrottlePolicy {
  /** Failures that start a lock (5). */
  readonly maxFailures: number;
  /** Lock length and the quiet time after which counting starts again (15 minutes). */
  readonly lockMs: number;
  /** Most records kept (1,000); the oldest lastFailedAt go first. */
  readonly maxRows: number;
}

interface Raw {
  login_id_key: string;
  failed_count: number | string;
  last_failed_at: unknown;
  locked_until: unknown;
}

function toRow(raw: Raw): LoginThrottleRow {
  return {
    loginIdKey: raw.login_id_key,
    failedCount: Number(raw.failed_count),
    lastFailedAt: toDateOrNull(raw.last_failed_at),
    lockedUntil: toDateOrNull(raw.locked_until),
  };
}

const COLUMNS = 'login_id_key, failed_count, last_failed_at, locked_until';

export interface LoginThrottleRepository {
  get(loginIdKey: string): Promise<LoginThrottleRow | null>;
  /**
   * Counts one failure atomically and returns the row after it. When that made a
   * new record, trims the table back to policy.maxRows.
   */
  recordFailure(loginIdKey: string, now: Date, policy: ThrottlePolicy): Promise<LoginThrottleRow>;
  /** Removes the row (login success, unlock command). Returns rows removed. */
  clear(loginIdKey: string): Promise<number>;
  /** Removes rows that are not locked and whose last failure is older than lockMs (BR1.6). */
  purgeStale(now: Date, policy: ThrottlePolicy): Promise<number>;
}

export function createLoginThrottleRepository(db: Queryable): LoginThrottleRepository {
  /** Removes the oldest records (by lastFailedAt, then key) over maxRows; keeps `newKey`. */
  async function trim(newKey: string, maxRows: number): Promise<void> {
    await db.query(
      `DELETE FROM admin_login_throttle
        WHERE login_id_key IN (
          SELECT login_id_key FROM admin_login_throttle
           WHERE login_id_key <> $1
           ORDER BY last_failed_at ASC NULLS FIRST, login_id_key ASC
           LIMIT GREATEST((SELECT count(*) FROM admin_login_throttle) - $2::int, 0)
        )`,
      [newKey, maxRows],
    );
  }

  return {
    async get(loginIdKey) {
      const r = await db.query<Raw>(
        `SELECT ${COLUMNS} FROM admin_login_throttle WHERE login_id_key = $1`,
        [loginIdKey],
      );
      const raw = r.rows[0];
      return raw ? toRow(raw) : null;
    },

    async recordFailure(loginIdKey, now, policy) {
      // $2 now, $3 max failures, $4 lock/quiet length in ms.
      const lockEnd = `($2::timestamptz + ($4::double precision * interval '1 millisecond'))`;
      const quietStart = `($2::timestamptz - ($4::double precision * interval '1 millisecond'))`;
      // Counting starts again after a lock ended, or after a quiet time with no lock.
      const restart = `(t.locked_until IS NOT NULL AND t.locked_until <= $2::timestamptz)
         OR (t.locked_until IS NULL AND (t.last_failed_at IS NULL OR t.last_failed_at <= ${quietStart}))`;
      const nextCount = `(CASE WHEN ${restart} THEN 1 ELSE t.failed_count + 1 END)`;
      // xmax = 0 only for a row this statement inserted (not for an update).
      const r = await db.query<Raw & { inserted: boolean }>(
        `INSERT INTO admin_login_throttle AS t (login_id_key, failed_count, last_failed_at, locked_until)
         VALUES ($1, 1, $2::timestamptz, CASE WHEN 1 >= $3::int THEN ${lockEnd} ELSE NULL END)
         ON CONFLICT (login_id_key) DO UPDATE SET
           failed_count = ${nextCount},
           last_failed_at = $2::timestamptz,
           locked_until = CASE
             WHEN t.locked_until IS NOT NULL AND t.locked_until > $2::timestamptz THEN t.locked_until
             WHEN ${nextCount} >= $3::int THEN ${lockEnd}
             ELSE NULL
           END
         RETURNING ${COLUMNS}, (t.xmax = 0) AS inserted`,
        [loginIdKey, now, policy.maxFailures, policy.lockMs],
      );
      const raw = r.rows[0];
      if (!raw) throw new Error('login throttle upsert returned no row');
      if (raw.inserted) await trim(loginIdKey, policy.maxRows);
      return toRow(raw);
    },

    async clear(loginIdKey) {
      const r = await db.query('DELETE FROM admin_login_throttle WHERE login_id_key = $1', [
        loginIdKey,
      ]);
      return r.rowCount;
    },

    async purgeStale(now, policy) {
      const r = await db.query(
        `DELETE FROM admin_login_throttle
          WHERE (locked_until IS NULL OR locked_until <= $1::timestamptz)
            AND (last_failed_at IS NULL
                 OR last_failed_at <= ($1::timestamptz - ($2::double precision * interval '1 millisecond')))`,
        [now, policy.lockMs],
      );
      return r.rowCount;
    },
  };
}
