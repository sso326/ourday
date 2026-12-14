/**
 * GuestCredential storage (hashes only, ADR-008). Also owns RecoveryLockout
 * clean-up for the "delete all" step (BR6.4).
 */
import type { CredentialKind } from '@contracts/guest-identity';
import type { Database, Queryable } from '../db/database';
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
  /**
   * U2 BR3.6: the credentialId of the guest's live recovery code (not revoked, not
   * expired at `now`), or null. Never returns the code or its hash.
   */
  findLiveRecoveryCredentialId(guestId: string, now: Date): Promise<string | null>;
}

/**
 * U2 BR3.3: stores a new recovery code and revokes the guest's older recovery codes
 * in one transaction, so a guest always has at most one live code. The guest row is
 * locked first, so two issues for the same guest at the same time run one after
 * the other. Browser credentials are not touched.
 */
export async function replaceRecoveryCredential(
  db: Database,
  credential: NewCredential,
  now: Date,
): Promise<void> {
  if (credential.kind !== 'recovery') throw new Error('replaceRecoveryCredential needs kind recovery');
  await db.transaction(async (tx) => {
    await tx.query('SELECT guest_id FROM guest WHERE guest_id = $1 FOR UPDATE', [
      credential.guestId,
    ]);
    const repository = createCredentialRepository(tx);
    await repository.revokeForGuest(credential.guestId, now, 'recovery');
    await repository.insert(credential);
  });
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

    async findLiveRecoveryCredentialId(guestId, now) {
      const result = await q.query<{ credential_id: string }>(
        `SELECT credential_id FROM guest_credential
          WHERE guest_id = $1 AND kind = 'recovery' AND revoked_at IS NULL
            AND (expires_at IS NULL OR expires_at > $2::timestamptz)
          ORDER BY issued_at DESC
          LIMIT 1`,
        [guestId, now.toISOString()],
      );
      return result.rows[0]?.credential_id ?? null;
    },
  };
}
