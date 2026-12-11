/**
 * Guest registration, functional-spec W1 step 7, in this exact order:
 *   1 origin -> 2 retry with the same registration key -> 3 per-address throttle
 *   -> 4 nickname -> 5 avatar -> 6 save guest + credential (or suggest a name).
 * Never throws: unexpected failures become INTERNAL (retryable).
 */
import type { AppError } from '@contracts/common';
import type { AvatarSlot, GuestProfile } from '@contracts/guest-identity';
import type { GardenStateReader } from '@contracts/garden-state';
import type { AvatarAvailability } from '../../domain/avatar-catalog';
import { validateAvatar } from '../../domain/avatar-validation';
import { checkNickname, nicknameKey, suggestionCandidates } from '../../domain/nickname';
import type { Clock } from '../clock';
import type { Database } from '../db/database';
import { errorFields, type ServerLogger } from '../logger';
import { createCredentialRepository } from './credential-repository';
import { toProfile } from './guest-record';
import { createGuestRepository } from './guest-repository';
import {
  endOfKoreanDay,
  generateSecret,
  hashClientIp,
  hashSecret,
  isValidRegistrationKey,
  newId,
} from './secrets';
import { createThrottleRepository } from './throttle-repository';

export const REGISTRATION_KEY_TTL_MS = 10 * 60 * 1000;

export interface RegistrationRequest {
  /** Origin header value, or undefined when the browser sent none. */
  readonly origin: string | undefined;
  /** Address from Fly-Client-IP only, or 'unknown' (BR4.4). */
  readonly clientIp: string;
  /** Parsed JSON body (untrusted). */
  readonly body: unknown;
}

export interface RegistrationSuccess {
  readonly ok: true;
  readonly guest: GuestProfile;
  /** Goes into the cookie only, never into the response body (BR4.1). */
  readonly secret: string;
  readonly expiresAt: Date;
  readonly adjustedSlots: AvatarSlot[];
  /** True when an earlier attempt with the same key was resumed (BR4.3). */
  readonly resumed: boolean;
}

export interface RegistrationFailure {
  readonly ok: false;
  readonly error: AppError;
  /** Only with NICKNAME_TAKEN, when a free name exists (BR2.4). */
  readonly suggestion?: string;
}

export type RegistrationOutcome = RegistrationSuccess | RegistrationFailure;

export interface RegistrationServiceDeps {
  readonly db: Database;
  readonly clock: Clock;
  readonly gardenState: GardenStateReader;
  readonly isAllowedOrigin: (origin: string | undefined) => boolean;
  readonly clientIpHashSecret: string;
  readonly availability: () => AvatarAvailability;
  readonly logger: ServerLogger;
}

const fail = (
  code: string,
  message: string,
  retryable = false,
  suggestion?: string,
): RegistrationFailure =>
  suggestion === undefined
    ? { ok: false, error: { code, message, retryable } }
    : { ok: false, error: { code, message, retryable }, suggestion };

function field(body: unknown, name: string): unknown {
  return typeof body === 'object' && body !== null
    ? (body as Record<string, unknown>)[name]
    : undefined;
}

export interface RegistrationService {
  register(request: RegistrationRequest): Promise<RegistrationOutcome>;
}

export function createRegistrationService(deps: RegistrationServiceDeps): RegistrationService {
  const guests = createGuestRepository(deps.db);
  const throttle = createThrottleRepository(deps.db);

  async function credentialExpiry(): Promise<Date | null> {
    const state = await deps.gardenState.getGardenState();
    if (!state.ok) return null;
    return endOfKoreanDay(state.value.weddingInfo.retentionUntil);
  }

  async function resume(
    registrationKeyHash: string,
    key: string,
    avatarInput: unknown,
    now: Date,
  ): Promise<RegistrationOutcome | null> {
    const candidate = await guests.findRetryCandidate(registrationKeyHash, key, now);
    if (!candidate) return null;
    const expiresAt = await credentialExpiry();
    if (!expiresAt) return fail('INTERNAL', 'credential expiry is not available', true);
    const secret = generateSecret();
    await deps.db.transaction(async (tx) => {
      const credentials = createCredentialRepository(tx);
      await credentials.revokeForGuest(candidate.guestId, now, 'browser');
      await credentials.insert({
        credentialId: newId(),
        guestId: candidate.guestId,
        kind: 'browser',
        secretHash: hashSecret(secret),
        issuedAt: now,
        expiresAt,
      });
    });
    const check = validateAvatar(avatarInput, deps.availability());
    return {
      ok: true,
      guest: toProfile(candidate),
      secret,
      expiresAt,
      adjustedSlots: check.ok ? check.value.adjustedSlots : [],
      resumed: true,
    };
  }

  async function suggest(nickname: string): Promise<string | undefined> {
    const candidates = suggestionCandidates(nickname);
    const taken = await guests.findTakenNicknameKeys(candidates.map(nicknameKey));
    return candidates.find((c) => !taken.has(nicknameKey(c)));
  }

  async function register(request: RegistrationRequest): Promise<RegistrationOutcome> {
    // 1. Origin (BR4.8).
    if (!deps.isAllowedOrigin(request.origin)) {
      return fail('FORBIDDEN_ORIGIN', 'request origin is not the garden service');
    }
    const now = deps.clock.now();
    const rawNickname = field(request.body, 'nickname');
    const avatarInput = field(request.body, 'avatar');
    const registrationKey = field(request.body, 'registrationKey');
    const registrationKeyHash = isValidRegistrationKey(registrationKey)
      ? hashSecret(registrationKey)
      : null;
    const nickname = checkNickname(rawNickname);

    // 2. Retry with the same key (BR4.3). Blocked guests are never resumed (BR4.7).
    if (registrationKeyHash && nickname.ok) {
      const resumed = await resume(registrationKeyHash, nickname.value.key, avatarInput, now);
      if (resumed) return resumed;
    }

    // 3. Per-address throttle (BR4.4). Retries above are not counted.
    const sourceKey = hashClientIp(request.clientIp, deps.clientIpHashSecret);
    if (!(await throttle.hit(sourceKey, now)).allowed) {
      return fail('RATE_LIMITED', 'too many registrations from this address', true);
    }

    // 4. Nickname (BR2.1, BR2.2).
    if (!nickname.ok) return fail(nickname.error.code, nickname.error.message);

    // 5. Avatar (BR3.1-BR3.3).
    const avatar = validateAvatar(avatarInput, deps.availability());
    if (!avatar.ok) return fail(avatar.error.code, avatar.error.message);

    // 6. Save together (BR4.1); a taken nickname gets a suggestion (BR2.3, BR2.4).
    const expiresAt = await credentialExpiry();
    if (!expiresAt) return fail('INTERNAL', 'credential expiry is not available', true);
    const guestId = newId();
    const secret = generateSecret();
    const outcome = await guests.saveNewGuest(
      {
        guestId,
        nickname: nickname.value.nickname,
        nicknameKey: nickname.value.key,
        avatar: avatar.value.avatar,
        createdAt: now,
        registrationKeyHash,
        registrationKeyExpiresAt: registrationKeyHash
          ? new Date(now.getTime() + REGISTRATION_KEY_TTL_MS)
          : null,
      },
      {
        credentialId: newId(),
        guestId,
        kind: 'browser',
        secretHash: hashSecret(secret),
        issuedAt: now,
        expiresAt,
      },
    );
    if (outcome === 'nickname_taken') {
      return fail(
        'NICKNAME_TAKEN',
        'nickname is already used',
        false,
        await suggest(nickname.value.nickname),
      );
    }
    return {
      ok: true,
      guest: {
        guestId,
        nickname: nickname.value.nickname,
        avatar: avatar.value.avatar,
        createdAt: now.toISOString(),
      },
      secret,
      expiresAt,
      adjustedSlots: avatar.value.adjustedSlots,
      resumed: false,
    };
  }

  return {
    async register(request) {
      try {
        return await register(request);
      } catch (error) {
        deps.logger.error(
          { event: 'guest.register_failed', ...errorFields(error) },
          'registration failed',
        );
        return fail('INTERNAL', 'unexpected failure while registering', true);
      }
    },
  };
}
