// Recovery service unit tests: fake C1 and fake U1 recovery extras, real lockout table (PGlite).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { err, ok } from '@contracts/common';
import type { GuestIdentityApi, GuestProfile } from '@contracts/guest-identity';
import { createLockoutRepository } from '../../server/lockout-repository';
import {
  createRecoveryService,
  lockKeyFor,
  type RecoveryCodeIssuer,
  type RecoveryService,
} from '../../server/recovery-service';
import { TEST_RECOVERY_HASH_SECRET } from '../support/fixtures';
import { ManualClock } from '../support/manual-clock';
import { createCapturingLogger, type CapturingLogger } from '../support/test-server';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

const GUEST: GuestProfile = {
  guestId: 'guest-1',
  nickname: '민지',
  avatar: {
    presetId: 'preset-1',
    parts: {
      skinTone: 'skin-1',
      hairStyle: 'hair-short',
      hairColor: 'hair-dark-brown',
      outfit: 'outfit-suit',
      outfitColor: 'outfit-forest',
      accessory: 'none',
    },
  },
  createdAt: '2027-01-05T03:00:00.000Z',
};
const LOCK_TOKEN = 'a'.repeat(43);
const RIGHT = 'ABCD2345';

function fakeIdentity(overrides: Partial<GuestIdentityApi> = {}): GuestIdentityApi {
  return {
    getGuestFromRequest: vi.fn(async (request) =>
      request.headers.cookie === 'ourday_guest=good' ? ok(GUEST) : err('NO_CREDENTIAL', 'none'),
    ),
    getGuest: vi.fn(async () => ok(GUEST)),
    listGuests: vi.fn(async () => ok([GUEST])),
    issueCredential: vi.fn(async () =>
      ok({ secret: 'new-browser-secret', expiresAt: '2028-02-27T15:00:00.000Z' }),
    ),
    verifyCredential: vi.fn(async (_kind, secret) =>
      secret === RIGHT ? ok({ guestId: GUEST.guestId }) : err('INVALID_CREDENTIAL', 'no'),
    ),
    revokeCredentials: vi.fn(async () => ok({ revoked: 0 })),
    ...overrides,
  };
}

function fakeRecoveryCodes(): RecoveryCodeIssuer {
  return {
    issue: vi.fn(async () =>
      ok({ code: RIGHT, credentialId: 'cred-1', expiresAt: '2028-02-27T15:00:00.000Z' }),
    ),
    currentCredentialId: vi.fn(async () => ok({ credentialId: 'cred-1' })),
  };
}

describe('recovery service', () => {
  let db: TestDatabase;
  let clock: ManualClock;
  let logger: CapturingLogger;
  let identity: GuestIdentityApi;
  let codes: RecoveryCodeIssuer;
  let service: RecoveryService;

  beforeEach(async () => {
    db = await createTestDatabase();
    clock = new ManualClock();
    logger = createCapturingLogger();
    identity = fakeIdentity();
    codes = fakeRecoveryCodes();
    service = createRecoveryService({
      identity,
      recoveryCodes: codes,
      lockouts: createLockoutRepository(db),
      recoveryHashSecret: TEST_RECOVERY_HASH_SECRET,
      clock,
      logger,
    });
  });
  afterEach(async () => {
    await db.close();
  });

  it('BR3.5 issues a code only to the guest checked from the cookie', async () => {
    expect(await service.issueCode({ headers: { cookie: 'ourday_guest=good' } })).toEqual({
      ok: true,
      value: { code: RIGHT, credentialId: 'cred-1' },
    });
    expect(codes.issue).toHaveBeenCalledWith(GUEST.guestId);
    expect(await service.issueCode({ headers: {} })).toMatchObject({
      ok: false,
      error: { code: 'NO_CREDENTIAL' },
    });
    expect(logger.events()).toContain('identity.recovery_issued');
  });

  it('BR4.1 cleans the typed code before C1 and lets the guest in (BR4.2, BR5.3)', async () => {
    await service.resume({ lockToken: LOCK_TOKEN, rawCode: 'WRONGCODE' });
    const outcome = await service.resume({ lockToken: LOCK_TOKEN, rawCode: ' abcd-2345 ' });
    expect(outcome).toMatchObject({ ok: true, guest: { guestId: GUEST.guestId } });
    expect(identity.verifyCredential).toHaveBeenLastCalledWith('recovery', RIGHT);
    expect(identity.issueCredential).toHaveBeenCalledWith(GUEST.guestId, 'browser');
    const lockKey = lockKeyFor(LOCK_TOKEN, TEST_RECOVERY_HASH_SECRET);
    const rows = await db.query('SELECT 1 FROM recovery_lockout WHERE lock_key = $1', [lockKey]);
    expect(rows.rows).toHaveLength(0);
  });

  it('BR4.1 a badly formed code is INVALID_CODE, counted, and never reaches C1', async () => {
    const outcome = await service.resume({ lockToken: LOCK_TOKEN, rawCode: 'x'.repeat(65) });
    expect(outcome).toMatchObject({ ok: false, error: { code: 'INVALID_CODE', retryable: false } });
    expect(identity.verifyCredential).not.toHaveBeenCalled();
    const rows = await db.query<{ failed_count: number }>('SELECT failed_count FROM recovery_lockout');
    expect(rows.rows[0]?.failed_count).toBe(1);
  });

  it('BR4.3 a revoked code answers the same INVALID_CODE as a wrong one', async () => {
    identity = fakeIdentity({
      verifyCredential: vi.fn(async () => err('CREDENTIAL_REVOKED', 'revoked')),
    });
    service = createRecoveryService({
      identity,
      recoveryCodes: codes,
      lockouts: createLockoutRepository(db),
      recoveryHashSecret: TEST_RECOVERY_HASH_SECRET,
      clock,
      logger,
    });
    expect(await service.resume({ lockToken: LOCK_TOKEN, rawCode: RIGHT })).toMatchObject({
      ok: false,
      error: { code: 'INVALID_CODE' },
    });
  });

  it('a verifyCredential INTERNAL is a retryable INTERNAL and is not counted', async () => {
    identity = fakeIdentity({
      verifyCredential: vi.fn(async () => err('INTERNAL', 'db down', true)),
    });
    service = createRecoveryService({
      identity,
      recoveryCodes: codes,
      lockouts: createLockoutRepository(db),
      recoveryHashSecret: TEST_RECOVERY_HASH_SECRET,
      clock,
      logger,
    });
    for (let i = 0; i < 6; i += 1) {
      expect(await service.resume({ lockToken: LOCK_TOKEN, rawCode: RIGHT })).toMatchObject({
        ok: false,
        error: { code: 'INTERNAL', retryable: true },
      });
    }
    expect((await db.query('SELECT 1 FROM recovery_lockout')).rows).toHaveLength(0);
  });

  it('BR5.1 while locked the code is not even checked; the time left counts down', async () => {
    for (let i = 0; i < 4; i += 1) await service.resume({ lockToken: LOCK_TOKEN, rawCode: 'ZZZZZZZZ' });
    expect(await service.resume({ lockToken: LOCK_TOKEN, rawCode: 'ZZZZZZZZ' })).toMatchObject({
      ok: false,
      error: { code: 'LOCKED', retryable: true },
      retryAfterSeconds: 600,
    });
    const calls = vi.mocked(identity.verifyCredential).mock.calls.length;
    clock.advance(30_000);
    expect(await service.resume({ lockToken: LOCK_TOKEN, rawCode: RIGHT })).toMatchObject({
      error: { code: 'LOCKED' },
      retryAfterSeconds: 570,
    });
    expect(vi.mocked(identity.verifyCredential).mock.calls.length).toBe(calls);
    // Another device is not locked.
    expect(await service.resume({ lockToken: 'b'.repeat(43), rawCode: RIGHT })).toMatchObject({
      ok: true,
    });
  });

  it('never logs codes, typed input or the lock token', async () => {
    await service.issueCode({ headers: { cookie: 'ourday_guest=good' } });
    await service.resume({ lockToken: LOCK_TOKEN, rawCode: 'TYPO2345' });
    await service.resume({ lockToken: LOCK_TOKEN, rawCode: RIGHT });
    const text = logger.text();
    expect(text).not.toContain(RIGHT);
    expect(text).not.toContain('TYPO2345');
    expect(text).not.toContain(LOCK_TOKEN);
    expect(text).not.toContain(lockKeyFor(LOCK_TOKEN, TEST_RECOVERY_HASH_SECRET));
    expect(text).not.toContain('new-browser-secret');
    expect(logger.events()).toEqual(
      expect.arrayContaining([
        'identity.recovery_issued',
        'identity.recovery_rejected',
        'identity.recovery_resumed',
      ]),
    );
  });
});
