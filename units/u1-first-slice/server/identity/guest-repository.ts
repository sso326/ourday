/**
 * Guest storage. A new guest and its first browser credential are saved in one
 * transaction (BR4.1); a nickname key clash comes back as a value, not an error (BR2.3).
 */
import type { AvatarConfig } from '@contracts/guest-identity';
import { isUniqueViolation, type Database, type Queryable } from '../db/database';
import { createCredentialRepository, type NewCredential } from './credential-repository';
import { toGuestRecord, type GuestRecord, type GuestRow } from './guest-record';

export const NICKNAME_KEY_CONSTRAINT = 'guest_nickname_key_unique';
const GUEST_COLUMNS = 'guest_id, nickname, nickname_key, avatar, created_at, access_blocked_at';

export interface NewGuest {
  readonly guestId: string;
  readonly nickname: string;
  readonly nicknameKey: string;
  readonly avatar: AvatarConfig;
  readonly createdAt: Date;
  /** Hash of the entry attempt key, kept 10 minutes (BR4.3). */
  readonly registrationKeyHash: string | null;
  readonly registrationKeyExpiresAt: Date | null;
}

export type SaveOutcome = 'created' | 'nickname_taken';

export interface GuestRepository {
  saveNewGuest(guest: NewGuest, credential: NewCredential): Promise<SaveOutcome>;
  /** A guest registered with this key and nickname key less than 10 minutes ago and not blocked (BR4.3, BR4.7). */
  findRetryCandidate(
    registrationKeyHash: string,
    nicknameKey: string,
    now: Date,
  ): Promise<GuestRecord | null>;
  /** Forgets registration keys older than their 10 minutes. */
  clearExpiredRegistrationKeys(now: Date): Promise<number>;
  findTakenNicknameKeys(keys: readonly string[]): Promise<Set<string>>;
  getById(guestId: string): Promise<GuestRecord | null>;
  listAll(): Promise<GuestRecord[]>;
  updateAvatar(guestId: string, avatar: AvatarConfig): Promise<GuestRecord | null>;
  /** Sets accessBlockedAt if not set yet; returns 1 when it changed. */
  markAccessBlocked(guestId: string, now: Date): Promise<number>;
  markAllAccessBlocked(now: Date): Promise<number>;
  deleteGuest(guestId: string): Promise<number>;
  deleteAll(): Promise<number>;
}

export function createGuestRepository(db: Database): GuestRepository {
  return {
    ...guestQueries(db),
    saveNewGuest: (guest, credential) => saveNewGuest(db, guest, credential),
  };
}

async function saveNewGuest(
  db: Database,
  guest: NewGuest,
  credential: NewCredential,
): Promise<SaveOutcome> {
  try {
    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO guest (guest_id, nickname, nickname_key, avatar, created_at,
                            registration_key_hash, registration_key_expires_at)
         VALUES ($1, $2, $3, $4::jsonb, $5::timestamptz, $6, $7::timestamptz)`,
        [
          guest.guestId,
          guest.nickname,
          guest.nicknameKey,
          JSON.stringify(guest.avatar),
          guest.createdAt.toISOString(),
          guest.registrationKeyHash,
          guest.registrationKeyExpiresAt?.toISOString() ?? null,
        ],
      );
      await createCredentialRepository(tx).insert(credential);
    });
    return 'created';
  } catch (error) {
    if (isUniqueViolation(error, NICKNAME_KEY_CONSTRAINT)) return 'nickname_taken';
    throw error;
  }
}

/** Queries usable both on the pool and inside a transaction. */
export function guestQueries(q: Queryable): Omit<GuestRepository, 'saveNewGuest'> {
  return {
    async findRetryCandidate(registrationKeyHash, nicknameKey, now) {
      const result = await q.query<GuestRow>(
        `SELECT ${GUEST_COLUMNS} FROM guest
          WHERE registration_key_hash = $1 AND nickname_key = $2
            AND registration_key_expires_at > $3::timestamptz
            AND access_blocked_at IS NULL`,
        [registrationKeyHash, nicknameKey, now.toISOString()],
      );
      const row = result.rows[0];
      return row ? toGuestRecord(row) : null;
    },

    async clearExpiredRegistrationKeys(now) {
      const result = await q.query(
        `UPDATE guest SET registration_key_hash = NULL, registration_key_expires_at = NULL
          WHERE registration_key_expires_at IS NOT NULL AND registration_key_expires_at <= $1::timestamptz`,
        [now.toISOString()],
      );
      return result.rowCount;
    },

    async findTakenNicknameKeys(keys) {
      if (keys.length === 0) return new Set();
      const result = await q.query<{ nickname_key: string }>(
        `SELECT nickname_key FROM guest WHERE nickname_key = ANY($1::text[])`,
        [[...keys]],
      );
      return new Set(result.rows.map((r) => r.nickname_key));
    },

    async getById(guestId) {
      const result = await q.query<GuestRow>(
        `SELECT ${GUEST_COLUMNS} FROM guest WHERE guest_id = $1`,
        [guestId],
      );
      const row = result.rows[0];
      return row ? toGuestRecord(row) : null;
    },

    async updateAvatar(guestId, avatar) {
      const result = await q.query<GuestRow>(
        `UPDATE guest SET avatar = $2::jsonb WHERE guest_id = $1 AND access_blocked_at IS NULL
          RETURNING ${GUEST_COLUMNS}`,
        [guestId, JSON.stringify(avatar)],
      );
      return result.rows[0] ? toGuestRecord(result.rows[0]) : null;
    },

    async listAll() {
      const result = await q.query<GuestRow>(
        `SELECT ${GUEST_COLUMNS} FROM guest ORDER BY created_at, guest_id`,
        [],
      );
      return result.rows.map(toGuestRecord);
    },

    async markAccessBlocked(guestId, now) {
      const result = await q.query(
        `UPDATE guest SET access_blocked_at = $2::timestamptz WHERE guest_id = $1 AND access_blocked_at IS NULL`,
        [guestId, now.toISOString()],
      );
      return result.rowCount;
    },

    async markAllAccessBlocked(now) {
      const result = await q.query(
        `UPDATE guest SET access_blocked_at = $1::timestamptz WHERE access_blocked_at IS NULL`,
        [now.toISOString()],
      );
      return result.rowCount;
    },

    async deleteGuest(guestId) {
      const result = await q.query(`DELETE FROM guest WHERE guest_id = $1`, [guestId]);
      return result.rowCount;
    },

    async deleteAll() {
      const result = await q.query(`DELETE FROM guest WHERE true`, []);
      return result.rowCount;
    },
  };
}
