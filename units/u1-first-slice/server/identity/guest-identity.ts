/**
 * C1 GuestIdentityApi (owner U1). Every function returns a Result and never throws.
 * The secret is read from the `ourday_guest` cookie only; query strings and bodies
 * are never looked at (BR4.5). Raw secrets and cookie headers are never logged.
 *
 * Recovery codes (U2 BR3.1~BR3.3, [Q5] A): `issueCredential(guestId, 'recovery')`
 * makes an 8-character code, stores only its HMAC keyed with RECOVERY_HASH_SECRET
 * and revokes the guest's older recovery code in the same transaction;
 * `verifyCredential('recovery', code)` looks the code up by the same keyed hash.
 * The browser kind is unchanged. `RecoveryCodes` is a GuestIdentity-internal
 * extra for U2 only (code number); it is not part of the shared contract.
 */
import { err, guard, ok, type GuestId, type Result } from '@contracts/common';
import type { CredentialKind, GuestIdentityApi, HttpRequest } from '@contracts/guest-identity';
import type { GardenStateReader } from '@contracts/garden-state';
import type { Clock } from '../clock';
import { isUniqueViolation, type Database } from '../db/database';
import { createCredentialRepository, replaceRecoveryCredential } from './credential-repository';
import { toProfile } from './guest-record';
import { createGuestRepository } from './guest-repository';
import {
  endOfKoreanDay,
  generateRecoveryCode,
  generateSecret,
  hashRecoveryCode,
  hashSecret,
  newId,
} from './secrets';

export const GUEST_COOKIE_NAME = 'ourday_guest';

/** Reads one cookie value from the Cookie header(s); undefined when absent or empty. */
export function readCookie(headers: HttpRequest['headers'], name: string): string | undefined {
  const raw = headers.cookie;
  const lines = Array.isArray(raw) ? raw : raw === undefined ? [] : [raw];
  for (const line of lines) {
    for (const part of line.split(';')) {
      const eq = part.indexOf('=');
      if (eq < 0) continue;
      if (part.slice(0, eq).trim() !== name) continue;
      const value = part.slice(eq + 1).trim();
      return value.length > 0 ? value : undefined;
    }
  }
  return undefined;
}

export interface GuestIdentityDeps {
  readonly db: Database;
  readonly clock: Clock;
  readonly gardenState: GardenStateReader;
  /** HMAC key for recovery codes (U2 BR3.2), 32+ bytes; checked by the server module. */
  readonly recoveryHashSecret: string;
}

export interface IssuedRecoveryCode {
  /** The raw code, returned once; only its keyed hash is stored. */
  readonly code: string;
  /** The code number shown to the guest app (U2 BR3.6). */
  readonly credentialId: string;
  readonly expiresAt: string;
}

/** GuestIdentity-internal extras for U2 (not in the shared contract). Never throw. */
export interface RecoveryCodes {
  /** New code for the guest; older recovery codes stop working (BR3.3). Errors: NOT_FOUND, INTERNAL. */
  issue(guestId: GuestId): Promise<Result<IssuedRecoveryCode>>;
  /** The guest's live code number, or null when there is none. Errors: INTERNAL. */
  currentCredentialId(guestId: GuestId): Promise<Result<{ credentialId: string | null }>>;
}

/** Credential expiry for a guest that may get one (BR4.2, BR4.7). */
async function credentialExpiry(
  deps: GuestIdentityDeps,
  guestId: GuestId,
): Promise<Result<{ expiresAt: Date }>> {
  const guest = await createGuestRepository(deps.db).getById(guestId);
  // BR4.7: a blocked guest gets no new credential.
  if (!guest || guest.accessBlockedAt !== null) return err('NOT_FOUND', 'guest not found');
  const state = await deps.gardenState.getGardenState();
  if (!state.ok) return err('INTERNAL', 'garden state unavailable', true);
  const expiresAt = endOfKoreanDay(state.value.weddingInfo.retentionUntil);
  if (!expiresAt) return err('INTERNAL', 'retention date is not a date', true);
  return ok({ expiresAt });
}

/** Issues one recovery code (BR3.1~BR3.3). A hash collision with another code is retried once. */
async function issueRecoveryCode(
  deps: GuestIdentityDeps,
  guestId: GuestId,
): Promise<Result<IssuedRecoveryCode>> {
  const expiry = await credentialExpiry(deps, guestId);
  if (!expiry.ok) return expiry;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const code = generateRecoveryCode();
    const credentialId = newId();
    const now = deps.clock.now();
    try {
      await replaceRecoveryCredential(
        deps.db,
        {
          credentialId,
          guestId,
          kind: 'recovery',
          secretHash: hashRecoveryCode(code, deps.recoveryHashSecret),
          issuedAt: now,
          expiresAt: expiry.value.expiresAt,
        },
        now,
      );
      return ok({ code, credentialId, expiresAt: expiry.value.expiresAt.toISOString() });
    } catch (error) {
      if (!isUniqueViolation(error, 'guest_credential_secret_hash_unique') || attempt > 0)
        throw error;
    }
  }
  return err('INTERNAL', 'could not make a unique recovery code', true);
}

export function createRecoveryCodes(deps: GuestIdentityDeps): RecoveryCodes {
  const credentials = createCredentialRepository(deps.db);
  return {
    issue: (guestId) => guard('issueRecoveryCode', () => issueRecoveryCode(deps, guestId)),
    currentCredentialId: (guestId) =>
      guard('currentRecoveryCredentialId', async () =>
        ok({
          credentialId: await credentials.findLiveRecoveryCredentialId(guestId, deps.clock.now()),
        }),
      ),
  };
}

export function createGuestIdentity(deps: GuestIdentityDeps): GuestIdentityApi {
  const guests = createGuestRepository(deps.db);
  const credentials = createCredentialRepository(deps.db);
  const isExpired = (expiresAt: Date | null) => expiresAt !== null && deps.clock.now() >= expiresAt;
  const lookupHash = (kind: CredentialKind, secret: string) =>
    kind === 'recovery' ? hashRecoveryCode(secret, deps.recoveryHashSecret) : hashSecret(secret);

  return {
    getGuestFromRequest: (request) =>
      guard('getGuestFromRequest', async () => {
        const secret = readCookie(request.headers, GUEST_COOKIE_NAME);
        if (!secret) return err('NO_CREDENTIAL', 'no guest credential cookie');
        const found = await credentials.findBySecretHash(hashSecret(secret));
        // A recovery code is not a browser cookie: treat it as unknown.
        if (!found || found.credential.kind !== 'browser')
          return err('NO_CREDENTIAL', 'credential not found');
        if (found.credential.revokedAt !== null || found.guest.accessBlockedAt !== null) {
          return err('CREDENTIAL_REVOKED', 'credential was revoked');
        }
        if (isExpired(found.credential.expiresAt))
          return err('CREDENTIAL_EXPIRED', 'credential expired');
        return ok(toProfile(found.guest));
      }),

    getGuest: (guestId) =>
      guard('getGuest', async () => {
        const guest = await guests.getById(guestId);
        return guest ? ok(toProfile(guest)) : err('NOT_FOUND', 'guest not found');
      }),

    listGuests: (adminId) =>
      guard('listGuests', async () => {
        // C6 requireAdmin runs before this call (U3); only the shape is checked here.
        if (typeof adminId !== 'string' || adminId.length === 0)
          return err('NOT_ADMIN', 'admin id missing');
        return ok((await guests.listAll()).map(toProfile));
      }),

    issueCredential: (guestId, kind: CredentialKind) =>
      guard('issueCredential', async () => {
        if (kind === 'recovery') {
          const issued = await issueRecoveryCode(deps, guestId);
          if (!issued.ok) return issued;
          return ok({ secret: issued.value.code, expiresAt: issued.value.expiresAt });
        }
        const expiry = await credentialExpiry(deps, guestId);
        if (!expiry.ok) return expiry;
        const expiresAt = expiry.value.expiresAt;
        const secret = generateSecret();
        await credentials.insert({
          credentialId: newId(),
          guestId,
          kind,
          secretHash: hashSecret(secret),
          issuedAt: deps.clock.now(),
          expiresAt,
        });
        return ok({ secret, expiresAt: expiresAt.toISOString() });
      }),

    verifyCredential: (kind, secret) =>
      guard('verifyCredential', async () => {
        if (typeof secret !== 'string' || secret.length === 0)
          return err('INVALID_CREDENTIAL', 'empty secret');
        const found = await credentials.findBySecretHash(lookupHash(kind, secret));
        if (!found || found.credential.kind !== kind)
          return err('INVALID_CREDENTIAL', 'credential not found');
        // BR4.7: a blocked guest is never let back in.
        if (found.credential.revokedAt !== null || found.guest.accessBlockedAt !== null) {
          return err('CREDENTIAL_REVOKED', 'credential was revoked');
        }
        if (isExpired(found.credential.expiresAt))
          return err('INVALID_CREDENTIAL', 'credential expired');
        return ok({ guestId: found.guest.guestId });
      }),

    revokeCredentials: (guestId) =>
      guard('revokeCredentials', async () => {
        const revoked = await credentials.revokeForGuest(guestId, deps.clock.now());
        return ok({ revoked });
      }),
  };
}
