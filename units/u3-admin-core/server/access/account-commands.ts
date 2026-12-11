/**
 * Admin account commands, run on the server only (BR1.7, BR1.8,
 * infrastructure-design cicd-pipeline.md "운영 작업"). There is no web path to
 * any of these.
 *
 * - create: password 12+ characters, at most two accounts, login id key unique.
 * - change password: also revokes every session of that account (lost phone).
 * - unlock: removes the lock record of that login id and logs admin.login_unlocked.
 *
 * Each refuses with a reason code and changes nothing. Passwords never reach a log.
 */
import { randomUUID } from 'node:crypto';
import { err, guard, ok, type AdminId, type Result } from '@contracts/common';
import { checkLoginId, loginIdKey } from '../../domain/login-id';
import type { Clock } from '../clock';
import { isUniqueViolation, type Database } from '../db/queryable';
import { silentLogger, type ServerLogger } from '../logger';
import {
  ADMIN_ACCOUNT_LOGIN_KEY_CONSTRAINT,
  createAdminAccountRepository,
} from './admin-account-repository';
import { createAdminSessionRepository } from './admin-session-repository';
import { createLoginThrottleRepository } from './login-throttle-repository';
import { DEFAULT_HASH_PARAMS, hashPassword, type ScryptParams } from './password';

export const MAX_ADMIN_ACCOUNTS = 2;
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 1024;
export const DISPLAY_NAME_MAX = 20;
export const UNLOCK_REASON_MAX = 100;

export interface AccountCommandDeps {
  readonly db: Database;
  readonly clock: Clock;
  readonly hashParams?: ScryptParams;
  readonly logger?: ServerLogger;
}

const length = (value: string) => [...value.normalize('NFC')].length;

function checkPassword(password: string): Result<void> {
  const n = length(password);
  if (n < PASSWORD_MIN_LENGTH) {
    return err('PASSWORD_TOO_SHORT', `password must be at least ${PASSWORD_MIN_LENGTH} characters`);
  }
  if (n > PASSWORD_MAX_LENGTH) return err('PASSWORD_TOO_LONG', 'password is too long');
  return ok(undefined);
}

/** Errors: INVALID_LOGIN_ID, INVALID_DISPLAY_NAME, PASSWORD_TOO_SHORT, PASSWORD_TOO_LONG, TOO_MANY_ACCOUNTS, DUPLICATE_LOGIN_ID. */
export function createAdminAccount(
  deps: AccountCommandDeps,
  input: { loginId: string; displayName: string; password: string },
): Promise<Result<{ adminId: AdminId }>> {
  return guard('createAdminAccount', async () => {
    const id = checkLoginId(input.loginId);
    if (!id.ok) return id;
    const displayName = input.displayName.trim().normalize('NFC');
    if (displayName.length === 0 || length(displayName) > DISPLAY_NAME_MAX) {
      return err('INVALID_DISPLAY_NAME', `display name must be 1-${DISPLAY_NAME_MAX} characters`);
    }
    const password = checkPassword(input.password);
    if (!password.ok) return password;

    const passwordHash = await hashPassword(input.password, deps.hashParams ?? DEFAULT_HASH_PARAMS);
    const now = deps.clock.now();
    const adminId = randomUUID();
    try {
      const created = await deps.db.transaction(async (tx) => {
        const accounts = createAdminAccountRepository(tx);
        // Two commands at once must not make a third account.
        await accounts.lockForCreate();
        if ((await accounts.count()) >= MAX_ADMIN_ACCOUNTS) {
          return err('TOO_MANY_ACCOUNTS', `there are already ${MAX_ADMIN_ACCOUNTS} admin accounts`);
        }
        if (await accounts.findByLoginIdKey(id.value.loginIdKey)) {
          return err('DUPLICATE_LOGIN_ID', 'that login id is taken');
        }
        await accounts.insert({
          adminId,
          loginId: id.value.loginId,
          loginIdKey: id.value.loginIdKey,
          displayName,
          passwordHash,
          passwordChangedAt: now,
          createdAt: now,
        });
        return ok({ adminId });
      });
      if (created.ok) {
        (deps.logger ?? silentLogger).info(
          { event: 'admin.account_created', adminId },
          'admin account created',
        );
      }
      return created;
    } catch (error) {
      if (isUniqueViolation(error, ADMIN_ACCOUNT_LOGIN_KEY_CONSTRAINT)) {
        return err('DUPLICATE_LOGIN_ID', 'that login id is taken');
      }
      throw error;
    }
  });
}

/** Errors: NOT_FOUND, PASSWORD_TOO_SHORT, PASSWORD_TOO_LONG. Revokes every session of the account. */
export function changeAdminPassword(
  deps: AccountCommandDeps,
  input: { loginId: string; password: string },
): Promise<Result<{ adminId: AdminId; revokedSessions: number }>> {
  return guard('changeAdminPassword', async () => {
    const password = checkPassword(input.password);
    if (!password.ok) return password;
    const passwordHash = await hashPassword(input.password, deps.hashParams ?? DEFAULT_HASH_PARAMS);
    const now = deps.clock.now();
    const result = await deps.db.transaction(async (tx) => {
      const account = await createAdminAccountRepository(tx).findByLoginIdKey(
        loginIdKey(input.loginId),
      );
      if (!account)
        return err<{ adminId: AdminId; revokedSessions: number }>('NOT_FOUND', 'no such admin');
      await createAdminAccountRepository(tx).updatePassword(account.adminId, passwordHash, now);
      const revokedSessions = await createAdminSessionRepository(tx).revokeAllForAdmin(
        account.adminId,
        now,
      );
      return ok({ adminId: account.adminId, revokedSessions });
    });
    if (result.ok) {
      (deps.logger ?? silentLogger).info(
        {
          event: 'admin.password_changed',
          adminId: result.value.adminId,
          revokedSessions: result.value.revokedSessions,
        },
        'admin password changed',
      );
    }
    return result;
  });
}

/** Errors: NOT_FOUND (no such admin), INVALID_INPUT (reason too long). */
export function unlockAdminLogin(
  deps: AccountCommandDeps,
  input: { loginId: string; reason?: string },
): Promise<Result<{ adminId: AdminId; cleared: boolean }>> {
  return guard('unlockAdminLogin', async () => {
    const reason = (input.reason ?? '').trim();
    if (length(reason) > UNLOCK_REASON_MAX) {
      return err('INVALID_INPUT', `reason must be at most ${UNLOCK_REASON_MAX} characters`);
    }
    const key = loginIdKey(input.loginId);
    const account = await createAdminAccountRepository(deps.db).findByLoginIdKey(key);
    if (!account) return err('NOT_FOUND', 'no such admin');
    const cleared = (await createLoginThrottleRepository(deps.db).clear(key)) > 0;
    // The adminId stands for the login id, which is never logged (BR1.10).
    (deps.logger ?? silentLogger).info(
      { event: 'admin.login_unlocked', adminId: account.adminId, cleared, reason },
      'admin login unlocked',
    );
    return ok({ adminId: account.adminId, cleared });
  });
}
