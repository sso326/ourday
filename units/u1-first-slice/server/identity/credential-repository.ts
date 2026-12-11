/**
 * GuestCredential storage (hashes only, ADR-008). Also owns RecoveryLockout
 * clean-up for the "delete all" step (BR6.4).
 */
import type { CredentialKind } from '@contracts/guest-identity';
import type { Queryable } from '../db/database';
import { toGuestRecord, type GuestRecord, type GuestRow } from './guest-record';

export interface NewCredential {
  readonly credentialId: string;
  readonly guestId: string;
  readonly kind: CredentialKind;
  readonly secretHash: string;
  readonly issuedAt: Date;
  readonly expiresAt: Date | null;
}

export interface CredentialRecord {
  readonly credentialId: string;
  readonly guestId: string;
  readonly kind: CredentialKind;
  readonly issuedAt: Date;
  readonly expiresAt: Date | null;
  readonly revokedAt: Date | null;
}

interface CredentialJoinRow extends GuestRow {
  credential_id: string;
  kind: CredentialKind;
  issued_at: Date;
  expires_at: Date | null;
  revoked_at: Date | null;
}

export interface CredentialRepository {
  insert(credential: NewCredential): Promise<void>;
  /** The credential with this hash and its guest, or null. */
  findBySecretHash(
    secretHash: string,
  ): Promise<{ credential: CredentialRecord; guest: GuestRecord } | null>;
  /** Revokes the guest's credentials that are not revoked yet; returns how many. */
  revokeForGuest(guestId: string, now: Date, kind?: CredentialKind): Promise<number>;
  revokeAll(now: Date): Promise<number>;
  deleteForGuest(guestId: string): Promise<number>;
  deleteAll(): Promise<number>;
  deleteAllRecoveryLockouts(): Promise<number>;
}

export function createCredentialRepository(q: Queryable): CredentialRepository {
  return {
    async insert(c) {
      await q.query(
        `INSERT INTO guest_credential (credential_id, guest_id, kind, secret_hash, issued_at, expires_at)
         VALUES ($1, $2, $3, $4, $5::timestamptz, $6::timestamptz)`,
        [
          c.credentialId,
          c.guestId,
          c.kind,
          c.secretHash,
          c.issuedAt.toISOString(),
          c.expiresAt?.toISOString() ?? null,
        ],
      );
    },

    async findBySecretHash(secretHash) {
      const result = await q.query<CredentialJoinRow>(
        `SELECT c.credential_id, c.kind, c.issued_at, c.expires_at, c.revoked_at,
                g.guest_id, g.nickname, g.nickname_key, g.avatar, g.created_at, g.access_blocked_at
           FROM guest_credential c
           JOIN guest g ON g.guest_id = c.guest_id
          WHERE c.secret_hash = $1`,
        [secretHash],
      );
      const row = result.rows[0];
      if (!row) return null;
      return {
        credential: {
          credentialId: row.credential_id,
          guestId: row.guest_id,
          kind: row.kind,
          issuedAt: row.issued_at,
          expiresAt: row.expires_at,
          revokedAt: row.revoked_at,
        },
        guest: toGuestRecord(row),
      };
    },

    async revokeForGuest(guestId, now, kind) {
      const result = await q.query(
        `UPDATE guest_credential SET revoked_at = $2::timestamptz
          WHERE guest_id = $1 AND revoked_at IS NULL AND ($3::text IS NULL OR kind = $3::text)`,
        [guestId, now.toISOString(), kind ?? null],
      );
      return result.rowCount;
    },

    async revokeAll(now) {
      const result = await q.query(
        `UPDATE guest_credential SET revoked_at = $1::timestamptz WHERE revoked_at IS NULL`,
        [now.toISOString()],
      );
      return result.rowCount;
    },

    async deleteForGuest(guestId) {
      const result = await q.query(`DELETE FROM guest_credential WHERE guest_id = $1`, [guestId]);
      return result.rowCount;
    },

    async deleteAll() {
      const result = await q.query(`DELETE FROM guest_credential WHERE true`, []);
      return result.rowCount;
    },

    async deleteAllRecoveryLockouts() {
      const result = await q.query(`DELETE FROM recovery_lockout WHERE true`, []);
      return result.rowCount;
    },
  };
}
