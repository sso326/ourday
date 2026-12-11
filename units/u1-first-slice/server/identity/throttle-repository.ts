/**
 * RegistrationThrottle (BR4.4): new registrations per hashed client address in a
 * one-minute window. Counting and checking happen in one statement, so parallel
 * requests can never push a window past the limit.
 */
import type { Queryable } from '../db/database';

export const REGISTRATIONS_PER_MINUTE = 30;

export interface ThrottleRepository {
  /** Counts one attempt; `allowed` is false once the window already holds `limit`. */
  hit(sourceKey: string, now: Date, limit?: number): Promise<{ allowed: boolean }>;
  /** Drops windows that started more than a minute ago. */
  purgeExpired(now: Date): Promise<number>;
  deleteAll(): Promise<number>;
}

export function createThrottleRepository(q: Queryable): ThrottleRepository {
  return {
    async hit(sourceKey, now, limit = REGISTRATIONS_PER_MINUTE) {
      const result = await q.query<{ count: number }>(
        `INSERT INTO registration_throttle AS t (source_key, window_started_at, count)
         VALUES ($1, $2::timestamptz, 1)
         ON CONFLICT (source_key) DO UPDATE SET
           window_started_at = CASE WHEN t.window_started_at <= $2::timestamptz - interval '1 minute'
                                    THEN EXCLUDED.window_started_at ELSE t.window_started_at END,
           count = CASE WHEN t.window_started_at <= $2::timestamptz - interval '1 minute'
                        THEN 1 ELSE t.count + 1 END
         WHERE t.window_started_at <= $2::timestamptz - interval '1 minute' OR t.count < $3::int
         RETURNING count`,
        [sourceKey, now.toISOString(), limit],
      );
      return { allowed: result.rows.length > 0 };
    },

    async purgeExpired(now) {
      const result = await q.query(
        `DELETE FROM registration_throttle WHERE window_started_at <= $1::timestamptz - interval '1 minute'`,
        [now.toISOString()],
      );
      return result.rowCount;
    },

    async deleteAll() {
      const result = await q.query(`DELETE FROM registration_throttle WHERE true`, []);
      return result.rowCount;
    },
  };
}
