/**
 * RecoveryLockout storage (BR5.1~BR5.4, entities.md). The table belongs to
 * GuestIdentity (U1 made its shape); U2 owns its rules ([Q5] A, infrastructure
 * "데이터베이스 안의 경계"). Every function returns a Result and never throws:
 * a store failure is INTERNAL (retryable).
 *
 * - recordFailure adds one wrong code in a single statement, so two requests for
 *   the same lockKey at the same time are both counted (BR5.2); the fifth locks.
 * - Every write sets updated_at to now; purgeStale removes rows that are not
 *   locked and have not changed for a day (infrastructure "저장소 정리").
 * - lockKey values are HMACs of the lock cookie; they are never logged.
 */
import { guard, ok, type Result } from '@contracts/common';
import { LOCK_MS, MAX_FAILURES, type LockoutState } from '../domain/lockout';
import { toDateOrNull, type Queryable } from './db/queryable';

/** Rows that are not locked and quiet for this long are removed. */
export const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

interface LockoutRow {
  failed_count: number;
  locked_until: unknown;
}

export interface LockoutRepository {
  /** The device's state, or null when it has no row. */
  get(lockKey: string): Promise<Result<LockoutState | null>>;
  /** One more wrong code, applied atomically; returns the state after it. */
  recordFailure(lockKey: string, now: Date): Promise<Result<LockoutState>>;
  /** BR5.3: a right code clears the device's row. */
  clear(lockKey: string): Promise<Result<{ cleared: number }>>;
  /** Removes rows that are not locked at `now` and unchanged for a day. */
  purgeStale(now: Date): Promise<Result<{ removed: number }>>;
}

const toState = (row: LockoutRow): LockoutState => ({
  failedCount: Number(row.failed_count),
  lockedUntil: toDateOrNull(row.locked_until),
});

export function createLockoutRepository(q: Queryable): LockoutRepository {
  return {
    get: (lockKey) =>
      guard('lockout.get', async () => {
        const result = await q.query<LockoutRow>(
          'SELECT failed_count, locked_until FROM recovery_lockout WHERE lock_key = $1',
          [lockKey],
        );
        const row = result.rows[0];
        return ok(row ? toState(row) : null);
      }),

    recordFailure: (lockKey, now) =>
      guard('lockout.recordFailure', async () => {
        // Same rule as domain/lockout.ts afterFailure, in one statement:
        // locked -> unchanged; else count + 1; the MAX_FAILURES-th locks for LOCK_MS and resets to 0.
        const result = await q.query<LockoutRow>(
          `INSERT INTO recovery_lockout AS r (lock_key, failed_count, locked_until, updated_at)
           VALUES ($1,
                   CASE WHEN 1 >= $3::int THEN 0 ELSE 1 END,
                   CASE WHEN 1 >= $3::int THEN $4::timestamptz ELSE NULL END,
                   $2::timestamptz)
           ON CONFLICT (lock_key) DO UPDATE SET
             failed_count = CASE
               WHEN r.locked_until > $2::timestamptz THEN r.failed_count
               WHEN r.failed_count + 1 >= $3::int THEN 0
               ELSE r.failed_count + 1 END,
             locked_until = CASE
               WHEN r.locked_until > $2::timestamptz THEN r.locked_until
               WHEN r.failed_count + 1 >= $3::int THEN $4::timestamptz
               ELSE r.locked_until END,
             updated_at = $2::timestamptz
           RETURNING failed_count, locked_until`,
          [lockKey, now.toISOString(), MAX_FAILURES, new Date(now.getTime() + LOCK_MS).toISOString()],
        );
        const row = result.rows[0];
        if (!row) throw new Error('recordFailure returned no row');
        return ok(toState(row));
      }),

    clear: (lockKey) =>
      guard('lockout.clear', async () => {
        const result = await q.query('DELETE FROM recovery_lockout WHERE lock_key = $1', [lockKey]);
        return ok({ cleared: result.rowCount });
      }),

    purgeStale: (now) =>
      guard('lockout.purgeStale', async () => {
        const result = await q.query(
          `DELETE FROM recovery_lockout
            WHERE (locked_until IS NULL OR locked_until <= $1::timestamptz)
              AND updated_at < $2::timestamptz`,
          [now.toISOString(), new Date(now.getTime() - STALE_AFTER_MS).toISOString()],
        );
        return ok({ removed: result.rowCount });
      }),
  };
}
