import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import { createGuestIdentity, readCookie } from '../../server/identity/guest-identity';
import { createGuestRepository } from '../../server/identity/guest-repository';
import { endOfKoreanDay } from '../../server/identity/secrets';
import {
  gardenState,
  identityFixture,
  RECOVERY_SECRET,
  request,
  type IdentityFixture,
} from './fixtures';

describe('C1 guest identity (BR4.5, BR4.7)', () => {
  let f: IdentityFixture;
  let identity: GuestIdentityApi;
  let guestId: string;
  let secret: string;

  beforeEach(async () => {
    f = await identityFixture();
    identity = createGuestIdentity({
      db: f.db,
      clock: f.clock,
      gardenState,
      recoveryHashSecret: RECOVERY_SECRET,
    });
    const outcome = await f.service.register(request('민지'));
    if (!outcome.ok) throw new Error(outcome.error.code);
    guestId = outcome.guest.guestId;
    secret = outcome.secret;
  });
  afterEach(async () => {
    await f.db.close();
  });

  const withCookie = (value: string) => ({ headers: { cookie: `ourday_guest=${value}` } });

  it('gives the four getGuestFromRequest results', async () => {
    expect(await identity.getGuestFromRequest(withCookie(secret))).toMatchObject({
      ok: true,
      value: { guestId },
    });
    expect(await identity.getGuestFromRequest({ headers: {} })).toMatchObject({
      error: { code: 'NO_CREDENTIAL' },
    });

    f.clock.setWall('2028-02-27T15:00:00.000Z');
    expect(await identity.getGuestFromRequest(withCookie(secret))).toMatchObject({
      error: { code: 'CREDENTIAL_EXPIRED' },
    });

    f.clock.setWall('2027-01-05T03:00:00.000Z');
    await identity.revokeCredentials(guestId);
    expect(await identity.getGuestFromRequest(withCookie(secret))).toMatchObject({
      error: { code: 'CREDENTIAL_REVOKED' },
    });
  });

  it('ignores a secret sent in the query string or anywhere but the cookie', async () => {
    const result = await identity.getGuestFromRequest({
      headers: {
        'x-ourday-guest': secret,
        referer: `https://garden.test/garden?ourday_guest=${secret}`,
      },
    });
    expect(result).toMatchObject({ ok: false, error: { code: 'NO_CREDENTIAL' } });
  });

  it('treats a blocked guest as revoked even with an unrevoked credential', async () => {
    await createGuestRepository(f.db).markAccessBlocked(guestId, f.clock.now());
    expect(await identity.getGuestFromRequest(withCookie(secret))).toMatchObject({
      error: { code: 'CREDENTIAL_REVOKED' },
    });
  });

  it('BR4.7 issues no credential to a blocked guest and verify says CREDENTIAL_REVOKED', async () => {
    const issued = await identity.issueCredential(guestId, 'recovery');
    if (!issued.ok) throw new Error(issued.error.code);
    expect(issued.value.expiresAt).toBe('2028-02-27T15:00:00.000Z');
    expect(await identity.verifyCredential('recovery', issued.value.secret)).toEqual({
      ok: true,
      value: { guestId },
    });
    expect(await identity.verifyCredential('browser', issued.value.secret)).toMatchObject({
      error: { code: 'INVALID_CREDENTIAL' },
    });

    await createGuestRepository(f.db).markAccessBlocked(guestId, f.clock.now());
    expect(await identity.issueCredential(guestId, 'recovery')).toMatchObject({
      error: { code: 'NOT_FOUND' },
    });
    expect(await identity.verifyCredential('recovery', issued.value.secret)).toMatchObject({
      error: { code: 'CREDENTIAL_REVOKED' },
    });
  });

  it('a recovery code is not accepted as the browser cookie', async () => {
    const issued = await identity.issueCredential(guestId, 'recovery');
    if (!issued.ok) throw new Error(issued.error.code);
    expect(await identity.getGuestFromRequest(withCookie(issued.value.secret))).toMatchObject({
      error: { code: 'NO_CREDENTIAL' },
    });
  });

  it('getGuest and listGuests', async () => {
    expect(await identity.getGuest(guestId)).toMatchObject({
      ok: true,
      value: { nickname: '민지' },
    });
    expect(await identity.getGuest('missing')).toMatchObject({ error: { code: 'NOT_FOUND' } });
    expect(await identity.listGuests('admin-1')).toMatchObject({ ok: true, value: [{ guestId }] });
    expect(await identity.listGuests('')).toMatchObject({ error: { code: 'NOT_ADMIN' } });
  });
});

describe('cookie and date helpers', () => {
  it('reads only the named cookie, from one or several headers', () => {
    expect(readCookie({ cookie: 'a=1; ourday_guest=abc; b=2' }, 'ourday_guest')).toBe('abc');
    expect(readCookie({ cookie: ['a=1', 'ourday_guest=xyz'] }, 'ourday_guest')).toBe('xyz');
    expect(readCookie({ cookie: 'not_ourday_guest=abc' }, 'ourday_guest')).toBeUndefined();
    expect(readCookie({ cookie: 'ourday_guest=' }, 'ourday_guest')).toBeUndefined();
  });

  it('BR4.2 ends the retention day at midnight Korea time', () => {
    expect(endOfKoreanDay('2028-02-27')?.toISOString()).toBe('2028-02-27T15:00:00.000Z');
    expect(endOfKoreanDay('2028-02-30')).toBeNull();
    expect(endOfKoreanDay('soon')).toBeNull();
  });
});
