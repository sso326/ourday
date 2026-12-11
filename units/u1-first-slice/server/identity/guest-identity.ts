/**
 * C1 GuestIdentityApi (owner U1). Every function returns a Result and never throws.
 * The secret is read from the `ourday_guest` cookie only; query strings and bodies
 * are never looked at (BR4.5). Raw secrets and cookie headers are never logged.
 */
import { err, guard, ok } from '@contracts/common';
import type { CredentialKind, GuestIdentityApi, HttpRequest } from '@contracts/guest-identity';
import type { GardenStateReader } from '@contracts/garden-state';
import type { Clock } from '../clock';
import type { Database } from '../db/database';
import { createCredentialRepository } from './credential-repository';
import { toProfile } from './guest-record';
import { createGuestRepository } from './guest-repository';
import { endOfKoreanDay, generateSecret, hashSecret, newId } from './secrets';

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
}

export function createGuestIdentity(deps: GuestIdentityDeps): GuestIdentityApi {
  const guests = createGuestRepository(deps.db);
  const credentials = createCredentialRepository(deps.db);
  const isExpired = (expiresAt: Date | null) => expiresAt !== null && deps.clock.now() >= expiresAt;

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
        const guest = await guests.getById(guestId);
        // BR4.7: a blocked guest gets no new credential.
        if (!guest || guest.accessBlockedAt !== null) return err('NOT_FOUND', 'guest not found');
        const state = await deps.gardenState.getGardenState();
        if (!state.ok) return err('INTERNAL', 'garden state unavailable', true);
        const expiresAt = endOfKoreanDay(state.value.weddingInfo.retentionUntil);
        if (!expiresAt) return err('INTERNAL', 'retention date is not a date', true);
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
        const found = await credentials.findBySecretHash(hashSecret(secret));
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
