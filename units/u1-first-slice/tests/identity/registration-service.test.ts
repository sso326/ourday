import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createGuestIdentity } from '../../server/identity/guest-identity';
import { createGuestRepository } from '../../server/identity/guest-repository';
import { hashSecret } from '../../server/identity/secrets';
import {
  gardenState,
  identityFixture,
  key,
  RECOVERY_SECRET,
  request,
  type IdentityFixture,
} from './fixtures';

describe('registration service (functional-spec W1 step 7)', () => {
  let f: IdentityFixture;
  beforeEach(async () => {
    f = await identityFixture();
  });
  afterEach(async () => {
    await f.db.close();
  });

  it('registers a guest; the profile carries no secret and only the hash is stored', async () => {
    const outcome = await f.service.register(request('민지'));
    if (!outcome.ok) throw new Error(outcome.error.code);

    expect(outcome.guest).toEqual({
      guestId: expect.any(String),
      nickname: '민지',
      avatar: expect.objectContaining({ presetId: 'preset-1' }),
      createdAt: '2027-01-05T03:00:00.000Z',
    });
    expect(JSON.stringify(outcome.guest)).not.toContain(outcome.secret);
    expect(outcome.secret.length).toBeGreaterThanOrEqual(43);
    expect(outcome.expiresAt.toISOString()).toBe('2028-02-27T15:00:00.000Z');

    const stored = await f.db.query<{ secret_hash: string }>(
      'SELECT secret_hash FROM guest_credential',
    );
    expect(stored.rows).toEqual([{ secret_hash: hashSecret(outcome.secret) }]);
  });

  it('BR4.8 refuses a foreign or missing origin before touching anything', async () => {
    const foreign = await f.service.register(request('민지', { origin: 'https://evil.example' }));
    const missing = await f.service.register(request('민지', { origin: undefined }));

    for (const outcome of [foreign, missing]) {
      expect(outcome).toMatchObject({
        ok: false,
        error: { code: 'FORBIDDEN_ORIGIN', retryable: false },
      });
    }
    const throttle = await f.db.query('SELECT * FROM registration_throttle');
    expect(throttle.rows).toEqual([]);
  });

  it('BR4.3 resumes the same guest for the same key and revokes the earlier credential', async () => {
    const registrationKey = key();
    const first = await f.service.register(request('민지', { registrationKey }));
    const again = await f.service.register(request('민지', { registrationKey }));
    if (!first.ok || !again.ok) throw new Error('expected success');

    expect(again.resumed).toBe(true);
    expect(again.guest.guestId).toBe(first.guest.guestId);
    expect(again.secret).not.toBe(first.secret);

    const identity = createGuestIdentity({
      db: f.db,
      clock: f.clock,
      gardenState,
      recoveryHashSecret: RECOVERY_SECRET,
    });
    const cookie = (secret: string) => ({ headers: { cookie: `ourday_guest=${secret}` } });
    expect(await identity.getGuestFromRequest(cookie(first.secret))).toMatchObject({
      ok: false,
      error: { code: 'CREDENTIAL_REVOKED' },
    });
    expect(await identity.getGuestFromRequest(cookie(again.secret))).toMatchObject({ ok: true });
  });

  it('BR4.3 does not resume after 10 minutes or with a different nickname', async () => {
    const registrationKey = key();
    await f.service.register(request('민지', { registrationKey }));

    const otherName = await f.service.register(request('하늘', { registrationKey }));
    expect(otherName).toMatchObject({ ok: true, resumed: false });

    f.clock.advance(10 * 60 * 1000);
    const late = await f.service.register(request('민지', { registrationKey }));
    expect(late).toMatchObject({ ok: false, error: { code: 'NICKNAME_TAKEN' } });
  });

  it('BR4.7 never resumes a guest whose access is blocked', async () => {
    const registrationKey = key();
    const first = await f.service.register(request('민지', { registrationKey }));
    if (!first.ok) throw new Error('expected success');
    await createGuestRepository(f.db).markAccessBlocked(first.guest.guestId, f.clock.now());

    const retry = await f.service.register(request('민지', { registrationKey }));
    expect(retry).toMatchObject({ ok: false, error: { code: 'NICKNAME_TAKEN' } });
  });

  it('BR4.4 refuses the 31st registration from one address within a minute', async () => {
    for (let i = 0; i < 30; i += 1) {
      expect((await f.service.register(request(`손님${i}`))).ok).toBe(true);
    }
    const blocked = await f.service.register(request('손님99'));
    expect(blocked).toMatchObject({ ok: false, error: { code: 'RATE_LIMITED', retryable: true } });

    const otherAddress = await f.service.register(request('손님99', { clientIp: '198.51.100.1' }));
    expect(otherAddress.ok).toBe(true);

    f.clock.advance(60_000);
    expect((await f.service.register(request('손님98'))).ok).toBe(true);
  });

  it('BR4.4 does not count a resumed retry', async () => {
    const registrationKey = key();
    await f.service.register(request('민지', { registrationKey }));
    for (let i = 0; i < 29; i += 1) await f.service.register(request(`손님${i}`));
    expect(await f.service.register(request('민지', { registrationKey }))).toMatchObject({
      ok: true,
      resumed: true,
    });
  });

  it('BR2.4 suggests a free name, and a new one once that is taken (BR2.5)', async () => {
    await f.service.register(request('민지'));
    await f.service.register(request('민지2'));

    const taken = await f.service.register(request('민지'));
    expect(taken).toMatchObject({
      ok: false,
      error: { code: 'NICKNAME_TAKEN' },
      suggestion: '민지3',
    });
  });

  it('BR2.4 gives no suggestion when every candidate is taken', async () => {
    await f.service.register(request('민지'));
    const keys = Array.from({ length: 998 }, (_, i) => `민지${i + 2}`);
    for (const [i, nickname] of keys.entries()) {
      await f.db.query(
        `INSERT INTO guest (guest_id, nickname, nickname_key, avatar, created_at) VALUES ($1, $2, $2, '{}'::jsonb, now())`,
        [`seed-${i}`, nickname],
      );
    }
    const taken = await f.service.register(request('민지'));
    expect(taken).toMatchObject({ ok: false, error: { code: 'NICKNAME_TAKEN' } });
    expect(taken).not.toHaveProperty('suggestion');
  });

  it('BR3.3 refuses with AVATARS_UNAVAILABLE while no guest avatar is approved', async () => {
    const locked = await identityFixture('locked');
    try {
      const outcome = await locked.service.register(request('민지'));
      expect(outcome).toMatchObject({ ok: false, error: { code: 'AVATARS_UNAVAILABLE' } });
      expect((await locked.db.query('SELECT * FROM guest')).rows).toEqual([]);
    } finally {
      await locked.db.close();
    }
  });

  it('returns INTERNAL (retryable) when the database fails, without throwing', async () => {
    await f.db.close();
    const outcome = await f.service.register(request('민지'));
    expect(outcome).toMatchObject({ ok: false, error: { code: 'INTERNAL', retryable: true } });
    f = await identityFixture(); // afterEach closes a live database
  });
});
