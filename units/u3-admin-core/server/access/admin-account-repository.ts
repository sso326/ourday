/**
 * AdminAccount storage (entities.md). Accounts are made by the server command
 * only (BR1.7); the web never creates or changes one (BR1.8).
 */
import { toDate, type Queryable } from '../db/queryable';

export interface AdminAccountRow {
  readonly adminId: string;
  readonly loginId: string;
  readonly loginIdKey: string;
  readonly displayName: string;
  readonly passwordHash: string;
  readonly passwordChangedAt: Date;
  readonly createdAt: Date;
}

interface Raw {
  admin_id: string;
  login_id: string;
  login_id_key: string;
  display_name: string;
  password_hash: string;
  password_changed_at: unknown;
  created_at: unknown;
}

const COLUMNS =
  'admin_id, login_id, login_id_key, display_name, password_hash, password_changed_at, created_at';

function toRow(raw: Raw): AdminAccountRow {
  return {
    adminId: raw.admin_id,
    loginId: raw.login_id,
    loginIdKey: raw.login_id_key,
    displayName: raw.display_name,
    passwordHash: raw.password_hash,
    passwordChangedAt: toDate(raw.password_changed_at),
    createdAt: toDate(raw.created_at),
  };
}

export const ADMIN_ACCOUNT_LOGIN_KEY_CONSTRAINT = 'admin_account_login_id_key_unique';

export interface AdminAccountRepository {
  findByLoginIdKey(loginIdKey: string): Promise<AdminAccountRow | null>;
  findById(adminId: string): Promise<AdminAccountRow | null>;
  count(): Promise<number>;
  /** Throws a unique violation when the login id key is taken. */
  insert(row: AdminAccountRow): Promise<void>;
  /** Returns 1 when the account exists. */
  updatePassword(adminId: string, passwordHash: string, changedAt: Date): Promise<number>;
  /** Serializes account creation (count check + insert) inside a transaction. */
  lockForCreate(): Promise<void>;
}

export function createAdminAccountRepository(db: Queryable): AdminAccountRepository {
  const one = async (sql: string, params: readonly unknown[]) => {
    const r = await db.query<Raw>(sql, params);
    const raw = r.rows[0];
    return raw ? toRow(raw) : null;
  };
  return {
    findByLoginIdKey: (loginIdKey) =>
      one(`SELECT ${COLUMNS} FROM admin_account WHERE login_id_key = $1`, [loginIdKey]),

    findById: (adminId) =>
      one(`SELECT ${COLUMNS} FROM admin_account WHERE admin_id = $1`, [adminId]),

    async count() {
      const r = await db.query<{ n: number | string }>(
        'SELECT count(*)::int AS n FROM admin_account',
      );
      return Number(r.rows[0]?.n ?? 0);
    },

    async insert(row) {
      await db.query(`INSERT INTO admin_account (${COLUMNS}) VALUES ($1, $2, $3, $4, $5, $6, $7)`, [
        row.adminId,
        row.loginId,
        row.loginIdKey,
        row.displayName,
        row.passwordHash,
        row.passwordChangedAt,
        row.createdAt,
      ]);
    },

    async updatePassword(adminId, passwordHash, changedAt) {
      const r = await db.query(
        'UPDATE admin_account SET password_hash = $2, password_changed_at = $3 WHERE admin_id = $1',
        [adminId, passwordHash, changedAt],
      );
      return r.rowCount;
    },

    async lockForCreate() {
      await db.query('LOCK TABLE admin_account IN SHARE ROW EXCLUSIVE MODE');
    },
  };
}
