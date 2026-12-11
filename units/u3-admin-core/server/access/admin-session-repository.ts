/**
 * AdminSession storage (entities.md, BR1.3, BR1.6, BR1.7). Only the hash of the
 * cookie secret is stored.
 */
import { toDate, toDateOrNull, type Queryable } from '../db/queryable';

export interface AdminSessionRow {
  readonly sessionId: string;
  readonly adminId: string;
  readonly secretHash: string;
  readonly createdAt: Date;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
}

/** A session found by its secret hash, joined with its (still existing) account. */
export interface FoundSession {
  readonly session: AdminSessionRow;
  readonly displayName: string;
}

interface Raw {
  session_id: string;
  admin_id: string;
  secret_hash: string;
  created_at: unknown;
  expires_at: unknown;
  revoked_at: unknown;
  display_name: string;
}

export interface AdminSessionRepository {
  insert(row: Omit<AdminSessionRow, 'revokedAt'>): Promise<void>;
  /** Null when no session has this hash or its account no longer exists. */
  findBySecretHash(secretHash: string): Promise<FoundSession | null>;
  /** Sets revokedAt when not set yet; returns 1 when it changed. */
  revokeBySecretHash(secretHash: string, now: Date): Promise<number>;
  /** Revokes every live session of one account (password change, lost phone). */
  revokeAllForAdmin(adminId: string, now: Date): Promise<number>;
  /** Deletes expired and revoked sessions (daily clean-up, BR1.6). */
  purgeFinished(now: Date): Promise<number>;
}

export function createAdminSessionRepository(db: Queryable): AdminSessionRepository {
  return {
    async insert(row) {
      await db.query(
        `INSERT INTO admin_session (session_id, admin_id, secret_hash, created_at, expires_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [row.sessionId, row.adminId, row.secretHash, row.createdAt, row.expiresAt],
      );
    },

    async findBySecretHash(secretHash) {
      const r = await db.query<Raw>(
        `SELECT s.session_id, s.admin_id, s.secret_hash, s.created_at, s.expires_at, s.revoked_at,
                a.display_name
           FROM admin_session s
           JOIN admin_account a ON a.admin_id = s.admin_id
          WHERE s.secret_hash = $1`,
        [secretHash],
      );
      const raw = r.rows[0];
      if (!raw) return null;
      return {
        session: {
          sessionId: raw.session_id,
          adminId: raw.admin_id,
          secretHash: raw.secret_hash,
          createdAt: toDate(raw.created_at),
          expiresAt: toDate(raw.expires_at),
          revokedAt: toDateOrNull(raw.revoked_at),
        },
        displayName: raw.display_name,
      };
    },

    async revokeBySecretHash(secretHash, now) {
      const r = await db.query(
        'UPDATE admin_session SET revoked_at = $2 WHERE secret_hash = $1 AND revoked_at IS NULL',
        [secretHash, now],
      );
      return r.rowCount;
    },

    async revokeAllForAdmin(adminId, now) {
      const r = await db.query(
        'UPDATE admin_session SET revoked_at = $2 WHERE admin_id = $1 AND revoked_at IS NULL',
        [adminId, now],
      );
      return r.rowCount;
    },

    async purgeFinished(now) {
      const r = await db.query(
        'DELETE FROM admin_session WHERE expires_at <= $1 OR revoked_at IS NOT NULL',
        [now],
      );
      return r.rowCount;
    },
  };
}
