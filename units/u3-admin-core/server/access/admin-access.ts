/**
 * AdminAccess: admin login, the C6 admin check, logout and clean-up
 * (BR1.1-BR1.6, BR1.10).
 *
 * Login refuses cheaply before the slow hash: a login key over 64 characters is
 * INVALID_LOGIN with no lock record (BR1.1), a locked key is LOCKED (BR1.2), and
 * when two slow comparisons already run in this process the answer is LOGIN_BUSY
 * (retryable), which is not counted as a failure (BR1.1).
 *
 * Logs carry the event name, the result code and the adminId only: never the
 * password, the session secret, the cookie header or the login id that was
 * typed (it may be a mistyped password).
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { AdminAccessApi } from '@contracts/admin-access';
import { err, guard, ok, type AdminId, type Result } from '@contracts/common';
import type { HttpRequest } from '@contracts/guest-identity';
import { isLoginIdKeyTooLong, loginIdKey } from '../../domain/login-id';
import { isLocked, LOGIN_THROTTLE_POLICY } from '../../domain/login-throttle';
import type { Clock } from '../clock';
import type { Database } from '../db/queryable';
import { ADMIN_SESSION_MS, readAdminCookie } from '../http/admin-cookie';
import { silentLogger, type ServerLogger } from '../logger';
import { createAdminAccountRepository } from './admin-account-repository';
import { createAdminSessionRepository } from './admin-session-repository';
import { createLoginThrottleRepository } from './login-throttle-repository';
import {
  createComparisonGate,
  createDummyHash,
  DEFAULT_HASH_PARAMS,
  verifyPassword,
  type ScryptParams,
} from './password';

/** 32 random bytes = 256 bits (BR1.3 asks for 128 or more). */
const SECRET_BYTES = 32;

/** Upper bounds that keep a login request cheap before any hashing. */
export const LOGIN_ID_INPUT_MAX = 100;
export const PASSWORD_INPUT_MAX = 1024;

export const loginInputSchema = z.strictObject({
  loginId: z.string().min(1).max(LOGIN_ID_INPUT_MAX),
  password: z.string().min(1).max(PASSWORD_INPUT_MAX),
});

export interface AdminIdentity {
  readonly adminId: AdminId;
  readonly displayName: string;
}

export interface LoginSuccess extends AdminIdentity {
  /** Goes only into the Set-Cookie header (BR1.3). */
  readonly secret: string;
  readonly expiresAt: Date;
}

export interface AdminAccess extends AdminAccessApi {
  /** Errors: INVALID_INPUT, INVALID_LOGIN, LOCKED (retryable), LOGIN_BUSY (retryable), INTERNAL. */
  login(input: unknown): Promise<Result<LoginSuccess>>;
  /** requireAdmin plus the display name. Same errors as requireAdmin. */
  me(request: HttpRequest): Promise<Result<AdminIdentity>>;
  /** Revokes the cookie's session if there is one. Succeeds without a cookie (BR1.6). */
  logout(request: HttpRequest): Promise<Result<void>>;
  /** Daily clean-up: finished sessions and stale lock records (BR1.6). */
  cleanUp(): Promise<Result<{ sessions: number; throttles: number }>>;
}

export interface AdminAccessDeps {
  readonly db: Database;
  readonly clock: Clock;
  readonly hashParams?: ScryptParams;
  readonly logger?: ServerLogger;
}

/** Only the SHA-256 of the cookie secret is stored (BR1.3). */
export function hashSessionSecret(secret: string): string {
  return createHash('sha256').update(secret, 'utf8').digest('hex');
}

export function createAdminAccess(deps: AdminAccessDeps): AdminAccess {
  const { db, clock } = deps;
  const logger = deps.logger ?? silentLogger;
  const accounts = createAdminAccountRepository(db);
  const sessions = createAdminSessionRepository(db);
  const throttles = createLoginThrottleRepository(db);
  const hashParams = deps.hashParams ?? DEFAULT_HASH_PARAMS;
  let dummyHash: Promise<string> | null = null;
  const dummy = () => (dummyHash ??= createDummyHash(hashParams));
  // One gate per AdminAccess; the server makes one AdminAccess (BR1.1: two at once).
  const comparisons = createComparisonGate();
  const invalidLogin = () => err('INVALID_LOGIN', 'login id or password does not match');

  async function check(request: HttpRequest): Promise<Result<AdminIdentity>> {
    const secret = readAdminCookie(request.headers);
    if (secret === null) return err('NOT_ADMIN', 'no admin session cookie');
    const found = await sessions.findBySecretHash(hashSessionSecret(secret));
    if (!found || found.session.revokedAt !== null)
      return err('NOT_ADMIN', 'no live admin session');
    if (clock.now().getTime() >= found.session.expiresAt.getTime()) {
      return err('SESSION_EXPIRED', 'admin session expired');
    }
    return ok({ adminId: found.session.adminId, displayName: found.displayName });
  }

  return {
    requireAdmin: (request) =>
      guard('requireAdmin', async () => {
        const result = await check(request);
        return result.ok ? ok({ adminId: result.value.adminId }) : result;
      }),

    me: (request) => guard('me', () => check(request)),

    login: (input) =>
      guard('login', async () => {
        const parsed = loginInputSchema.safeParse(input);
        if (!parsed.success) return err('INVALID_INPUT', 'loginId and password are required');
        const key = loginIdKey(parsed.data.loginId);
        const now = clock.now();

        // BR1.1: no account has a key this long; no lock record, no comparison.
        if (isLoginIdKeyTooLong(key)) {
          logger.warn(
            { event: 'admin.login_failed', code: 'INVALID_LOGIN', reason: 'LOGIN_ID_TOO_LONG' },
            'admin login failed',
          );
          return invalidLogin();
        }

        // BR1.2: while locked, refuse without comparing the password.
        if (isLocked(await throttles.get(key), now)) {
          logger.warn({ event: 'admin.login_failed', code: 'LOCKED' }, 'admin login refused');
          return err('LOCKED', 'login is locked for a while', true);
        }

        // BR1.1: compare once either way so both paths take about the same time,
        // and at most two slow comparisons at once in this process.
        const account = await accounts.findByLoginIdKey(key);
        const stored = account?.passwordHash ?? (await dummy());
        const compared = await comparisons.tryRun(() =>
          verifyPassword(stored, parsed.data.password),
        );
        if (!compared.ran) {
          // Not a failure: nothing is counted, and the typed id is not logged (BR1.10).
          logger.warn({ event: 'admin.login_busy', code: 'LOGIN_BUSY' }, 'admin login busy');
          return err('LOGIN_BUSY', 'too many logins are being checked; try again shortly', true);
        }
        if (!account || !compared.value) {
          const after = await throttles.recordFailure(key, now, LOGIN_THROTTLE_POLICY);
          if (isLocked(after, now)) {
            logger.warn({ event: 'admin.login_locked' }, 'admin login locked');
            return err('LOCKED', 'login is locked for a while', true);
          }
          logger.warn({ event: 'admin.login_failed', code: 'INVALID_LOGIN' }, 'admin login failed');
          return invalidLogin();
        }

        await throttles.clear(key);
        const secret = randomBytes(SECRET_BYTES).toString('base64url');
        const expiresAt = new Date(now.getTime() + ADMIN_SESSION_MS);
        await sessions.insert({
          sessionId: randomUUID(),
          adminId: account.adminId,
          secretHash: hashSessionSecret(secret),
          createdAt: now,
          expiresAt,
        });
        logger.info(
          { event: 'admin.login_succeeded', adminId: account.adminId },
          'admin logged in',
        );
        return ok({
          adminId: account.adminId,
          displayName: account.displayName,
          secret,
          expiresAt,
        });
      }),

    logout: (request) =>
      guard('logout', async () => {
        const secret = readAdminCookie(request.headers);
        if (secret !== null) {
          const found = await sessions.findBySecretHash(hashSessionSecret(secret));
          const revoked = await sessions.revokeBySecretHash(hashSessionSecret(secret), clock.now());
          if (found && revoked > 0) {
            logger.info(
              { event: 'admin.logged_out', adminId: found.session.adminId },
              'admin logged out',
            );
          }
        }
        return ok(undefined);
      }),

    cleanUp: () =>
      guard('cleanUp', async () => {
        const now = clock.now();
        const removedSessions = await sessions.purgeFinished(now);
        const removedThrottles = await throttles.purgeStale(now, LOGIN_THROTTLE_POLICY);
        return ok({ sessions: removedSessions, throttles: removedThrottles });
      }),
  };
}
