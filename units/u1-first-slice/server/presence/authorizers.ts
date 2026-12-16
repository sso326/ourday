/**
 * garden channel authorizers (C3 garden-channel-access, BR5.1).
 * Authorizers run in registration order and the first one that passes wins.
 * U1 registers the guest authorizer itself; it is C1 getGuestFromRequest.
 * Other Units (U6 venue screen) register through C3 registerChannelAuthorizer.
 * Each socket path runs only the roles it accepts (garden-socket.ts: /ws/garden guest,
 * /admin/ws/garden venue; U6 functional design "공유 계약과 다른 폴더에 필요한 변경" 2).
 */
import { err, ok, type Result } from '@contracts/common';
import type { ChannelAuthorizer, ChannelGrant, ChannelRole } from '@contracts/garden-realtime';
import type { GuestIdentityApi, GuestProfile, HttpRequest } from '@contracts/guest-identity';

export interface Authorization {
  readonly grant: ChannelGrant;
  /** Known for U1's own guest authorizer; other roles carry no profile. */
  readonly profile: GuestProfile | null;
}

interface Entry {
  readonly role: ChannelRole;
  authorize(request: HttpRequest): Promise<Result<Authorization>>;
}

export interface AuthorizerRegistry {
  /** C3 registerChannelAuthorizer. Errors: DUPLICATE_ROLE. */
  register(authorizer: ChannelAuthorizer): Result<void>;
  /**
   * Runs the authorizers in order, only those for `roles` when given (every role when left
   * out); NOT_AUTHORIZED when none passes or none is registered for those roles. Never throws.
   */
  authorize(request: HttpRequest, roles?: readonly ChannelRole[]): Promise<Result<Authorization>>;
}

export function createAuthorizerRegistry(identity: GuestIdentityApi): AuthorizerRegistry {
  const entries: Entry[] = [
    {
      role: 'guest',
      async authorize(request) {
        const guest = await identity.getGuestFromRequest(request);
        if (!guest.ok) return guest;
        return ok({ grant: { role: 'guest', guestId: guest.value.guestId }, profile: guest.value });
      },
    },
  ];

  return {
    register(authorizer) {
      if (entries.some((e) => e.role === authorizer.role)) {
        return err(
          'DUPLICATE_ROLE',
          `an authorizer for role ${authorizer.role} is already registered`,
        );
      }
      entries.push({
        role: authorizer.role,
        async authorize(request) {
          const result = await authorizer.authorize(request);
          if (!result.ok) return result;
          // An authorizer may only grant its own role; a guest grant must name the guest.
          if (result.value.role !== authorizer.role) return err('NOT_AUTHORIZED', 'role mismatch');
          if (result.value.role === 'guest' && !result.value.guestId)
            return err('NOT_AUTHORIZED', 'no guest id');
          return ok({ grant: result.value, profile: null });
        },
      });
      return ok(undefined);
    },

    async authorize(request, roles) {
      let retryable = false;
      for (const entry of entries) {
        if (roles && !roles.includes(entry.role)) continue;
        try {
          const result = await entry.authorize(request);
          if (result.ok) return result;
          retryable ||= result.error.retryable;
        } catch {
          // A throwing authorizer counts as "did not pass"; the next one is tried.
          retryable = true;
        }
      }
      // A server-side failure (e.g. database down) is not a verdict on the cookie:
      // report it as retryable so the socket closes without NOT_AUTHORIZED.
      return retryable
        ? err('INTERNAL', 'an authorizer failed unexpectedly', true)
        : err('NOT_AUTHORIZED', 'no authorizer passed');
    },
  };
}
