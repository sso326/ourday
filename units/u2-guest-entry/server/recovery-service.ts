/**
 * Recovery code service (functional-spec W4, W5, W6; BR3.4~BR3.7, BR4.1~BR4.5, BR5.1~BR5.5).
 *
 * - Getting a code and reading the current code number need a guest checked by
 *   C1 getGuestFromRequest; a guest id is never taken from the request (BR3.5).
 * - Resuming: lock check first (BR5.1), then clean-up and format (BR4.1), then
 *   C1 verifyCredential. Every refusal is one INVALID_CODE (BR4.3) and counts
 *   towards the lock (BR5.2). A verifyCredential INTERNAL is not counted and is
 *   answered as a retryable INTERNAL (functional design review).
 * - On success the device's count is cleared (BR5.3) and C1 issues this device a
 *   new browser credential (BR4.2); the other device and the code stay (BR4.4).
 *
 * Never logged: recovery codes (issued or typed), lock cookie values, lockKey,
 * cookie values, RECOVERY_HASH_SECRET (monitoring-design.md).
 */
import { createHmac } from 'node:crypto';
import { guard, ok, type AppError, type Result } from '@contracts/common';
import type { GuestIdentityApi, GuestProfile, HttpRequest } from '@contracts/guest-identity';
import { lockStatus } from '../domain/lockout';
import { normalizeRecoveryCode } from '../domain/recovery-code';
import type { LockoutRepository } from './lockout-repository';

/** Structured logger shape (Fastify's pino logger fits it). */
export interface ServerLogger {
  info(obj: object, msg?: string): void;
  warn(obj: object, msg?: string): void;
  error(obj: object, msg?: string): void;
}

export const silentLogger: ServerLogger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};

/** Wall-clock time source, injected so tests move time without waiting. */
export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };

/**
 * GuestIdentity-internal recovery code extras (U1 `recoveryCodes`), handed in by
 * apps/web. Not a shared contract: U2 is its only user.
 */
export interface RecoveryCodeIssuer {
  issue(
    guestId: string,
  ): Promise<Result<{ code: string; credentialId: string; expiresAt: string }>>;
  currentCredentialId(guestId: string): Promise<Result<{ credentialId: string | null }>>;
}

export type ResumeOutcome =
  | {
      readonly ok: true;
      readonly guest: GuestProfile;
      /** New browser credential for this device (goes only into the HttpOnly cookie). */
      readonly secret: string;
      readonly expiresAt: Date;
    }
  | { readonly ok: false; readonly error: AppError; readonly retryAfterSeconds?: number };

export interface RecoveryServiceDeps {
  readonly identity: GuestIdentityApi;
  readonly recoveryCodes: RecoveryCodeIssuer;
  readonly lockouts: LockoutRepository;
  readonly recoveryHashSecret: string;
  readonly clock: Clock;
  readonly logger: ServerLogger;
}

export interface RecoveryService {
  /** W4: a new code for the checked guest (older code stops working, BR3.3). */
  issueCode(request: HttpRequest): Promise<Result<{ code: string; credentialId: string }>>;
  /** W4 step 6: the checked guest's live code number, never the code. */
  currentCode(request: HttpRequest): Promise<Result<{ credentialId: string | null }>>;
  /** W5/W6: resume with a typed code from the device named by its lock cookie value. */
  resume(input: { readonly lockToken: string; readonly rawCode: unknown }): Promise<ResumeOutcome>;
}

const INVALID_CODE: AppError = {
  code: 'INVALID_CODE',
  retryable: false,
  message: 'recovery code not accepted',
};
const INTERNAL: AppError = { code: 'INTERNAL', retryable: true, message: 'unexpected failure' };

/** BR5.1: lockKey = HMAC-SHA256(lock cookie value) keyed with RECOVERY_HASH_SECRET. */
export function lockKeyFor(lockToken: string, recoveryHashSecret: string): string {
  return createHmac('sha256', recoveryHashSecret).update(lockToken, 'utf8').digest('hex');
}

export function createRecoveryService(deps: RecoveryServiceDeps): RecoveryService {
  const { identity, recoveryCodes, lockouts, logger } = deps;

  const locked = (retryAfterSeconds: number): ResumeOutcome => ({
    ok: false,
    error: { code: 'LOCKED', retryable: true, message: 'recovery code entry is locked' },
    retryAfterSeconds,
  });
  const internal = (): ResumeOutcome => ({ ok: false, error: INTERNAL });

  /** BR5.2: one more wrong code; the answer is INVALID_CODE or, at the fifth, LOCKED. */
  async function refuse(lockKey: string, now: Date): Promise<ResumeOutcome> {
    const counted = await lockouts.recordFailure(lockKey, now);
    if (!counted.ok) {
      logger.error({ event: 'identity.recovery_failed', step: 'count' }, 'lockout write failed');
      return internal();
    }
    const status = lockStatus(counted.value, now);
    if (status.locked) {
      logger.warn({ event: 'identity.recovery_locked' }, 'recovery code entry locked');
      logger.info({ event: 'identity.recovery_rejected', reason: 'LOCKED' }, 'recovery refused');
      return locked(status.retryAfterSeconds);
    }
    logger.info({ event: 'identity.recovery_rejected', reason: 'INVALID_CODE' }, 'recovery refused');
    return { ok: false, error: INVALID_CODE };
  }

  return {
    issueCode: (request) =>
      guard('issueRecoveryCode', async () => {
        const guest = await identity.getGuestFromRequest(request);
        if (!guest.ok) return guest;
        const issued = await recoveryCodes.issue(guest.value.guestId);
        if (!issued.ok) return issued;
        logger.info(
          { event: 'identity.recovery_issued', guestId: guest.value.guestId },
          'recovery code issued',
        );
        return ok({ code: issued.value.code, credentialId: issued.value.credentialId });
      }),

    currentCode: (request) =>
      guard('currentRecoveryCode', async () => {
        const guest = await identity.getGuestFromRequest(request);
        if (!guest.ok) return guest;
        return recoveryCodes.currentCredentialId(guest.value.guestId);
      }),

    async resume({ lockToken, rawCode }) {
      try {
        const now = deps.clock.now();
        const lockKey = lockKeyFor(lockToken, deps.recoveryHashSecret);

        // Storage clean-up rides along with code entry (no scheduled job); a failure here is not fatal.
        const purged = await lockouts.purgeStale(now);
        if (!purged.ok) logger.warn({ event: 'identity.recovery_purge_failed' }, 'purge failed');

        const state = await lockouts.get(lockKey);
        if (!state.ok) {
          logger.error({ event: 'identity.recovery_failed', step: 'lock' }, 'lockout read failed');
          return internal();
        }
        const status = lockStatus(state.value, now);
        if (status.locked) {
          logger.info({ event: 'identity.recovery_rejected', reason: 'LOCKED' }, 'recovery refused');
          return locked(status.retryAfterSeconds);
        }

        const code = normalizeRecoveryCode(rawCode);
        if (code === null) return await refuse(lockKey, now);

        const verified = await identity.verifyCredential('recovery', code);
        if (!verified.ok) {
          if (verified.error.code === 'INTERNAL') {
            logger.error({ event: 'identity.recovery_failed', step: 'verify' }, 'verify failed');
            return internal();
          }
          return await refuse(lockKey, now);
        }
        const guestId = verified.value.guestId;

        const cleared = await lockouts.clear(lockKey);
        if (!cleared.ok) logger.warn({ event: 'identity.recovery_clear_failed' }, 'clear failed');

        const issued = await identity.issueCredential(guestId, 'browser');
        if (!issued.ok) {
          // NOT_FOUND here means the guest was blocked a moment ago: same answer as a wrong code.
          if (issued.error.code === 'NOT_FOUND') return { ok: false, error: INVALID_CODE };
          logger.error({ event: 'identity.recovery_failed', step: 'issue' }, 'issue failed');
          return internal();
        }
        const guest = await identity.getGuest(guestId);
        if (!guest.ok) {
          logger.error({ event: 'identity.recovery_failed', step: 'guest' }, 'guest read failed');
          return internal();
        }
        const expiresAt = issued.value.expiresAt ? new Date(issued.value.expiresAt) : null;
        if (!expiresAt || Number.isNaN(expiresAt.getTime())) return internal();
        logger.info({ event: 'identity.recovery_resumed', guestId }, 'resumed with recovery code');
        return { ok: true, guest: guest.value, secret: issued.value.secret, expiresAt };
      } catch {
        logger.error({ event: 'identity.recovery_failed', step: 'unexpected' }, 'resume failed');
        return internal();
      }
    },
  };
}
