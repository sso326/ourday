import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAdminAccount } from '../../server/access/account-commands';
import { createAdminAccess, type AdminAccess } from '../../server/access/admin-access';
import * as password from '../../server/access/password';
import { createCapturingLogger, type CapturingLogger } from '../support/capturing-logger';
import { ManualClock } from '../support/manual-clock';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

vi.mock('../../server/access/password', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../server/access/password')>();
  return { ...original, verifyPassword: vi.fn(original.verifyPassword) };
});

const FAST = { N: 1024, r: 8, p: 1, keyLength: 32 };
const MIN = 60_000;

describe('AdminAccess service', () => {
  let db: TestDatabase;
  let clock: ManualClock;
  let logger: CapturingLogger;
  let access: AdminAccess;
  let adminId: string;
  /** Throwaway, lives only in this test database. */
  const secret = `pw-${randomUUID()}`;

  beforeEach(async () => {
    db = await createTestDatabase();
    clock = new ManualClock('2027-02-20T00:00:00.000Z');
    logger = createCapturingLogger();
    const created = await createAdminAccount(
      { db, clock, hashParams: FAST },
      { loginId: 'Groom', displayName: '진용', password: secret },
    );
    if (!created.ok) throw new Error(created.error.code);
    adminId = created.value.adminId;
    access = createAdminAccess({ db, clock, hashParams: FAST, logger });
    vi.mocked(password.verifyPassword).mockClear();
  });
  afterEach(async () => {
    await db.close();
  });

  const login = (loginId: string, pw = secret) => access.login({ loginId, password: pw });
  const cookieOf = (value: string) => ({ headers: { cookie: `ourday_admin=${value}` } });

  it('logs in with a folded login id and gives a 256-bit secret that only the cookie carries', async () => {
    const result = await login('  GROOM ');
    if (!result.ok) throw new Error(result.error.code);
    expect(result.value).toMatchObject({ adminId, displayName: '진용' });
    expect(Buffer.from(result.value.secret, 'base64url')).toHaveLength(32);
    expect(result.value.expiresAt.toISOString()).toBe('2027-04-21T00:00:00.000Z');
    expect(await access.me(cookieOf(result.value.secret))).toEqual({
      ok: true,
      value: { adminId, displayName: '진용' },
    });
  });

  it('answers the same INVALID_LOGIN for an unknown id and a wrong password, comparing a hash both times', async () => {
    const unknown = await login('nobody');
    const wrong = await login('groom', 'not-the-password!');
    expect(unknown).toEqual(wrong);
    expect(unknown).toMatchObject({
      ok: false,
      error: { code: 'INVALID_LOGIN', retryable: false },
    });
    expect(vi.mocked(password.verifyPassword)).toHaveBeenCalledTimes(2);
    const [dummyHash] = vi.mocked(password.verifyPassword).mock.calls[0] ?? [];
    expect(password.parseStoredHash(dummyHash ?? '')?.params).toEqual(FAST);
  });

  it('locks on the 5th failure, refuses even the right password without comparing, and opens at 15 minutes', async () => {
    for (let i = 0; i < 4; i += 1) {
      expect(await login('groom', 'wrong-password!!')).toMatchObject({
        ok: false,
        error: { code: 'INVALID_LOGIN' },
      });
    }
    expect(await login('groom', 'wrong-password!!')).toMatchObject({
      ok: false,
      error: { code: 'LOCKED', retryable: true },
    });
    vi.mocked(password.verifyPassword).mockClear();
    clock.advance(15 * MIN - 1);
    expect(await login('groom')).toMatchObject({ ok: false, error: { code: 'LOCKED' } });
    expect(vi.mocked(password.verifyPassword)).not.toHaveBeenCalled();
    clock.advance(1);
    expect((await login('groom')).ok).toBe(true);
  });

  it('counts unknown ids too, and a success clears the count', async () => {
    for (let i = 0; i < 5; i += 1) await login('ghost');
    expect(await login('ghost')).toMatchObject({ ok: false, error: { code: 'LOCKED' } });
    for (let i = 0; i < 4; i += 1) await login('groom', 'wrong-password!!');
    expect((await login('groom')).ok).toBe(true);
    expect(await login('groom', 'wrong-password!!')).toMatchObject({
      error: { code: 'INVALID_LOGIN' },
    });
  });

  it('refuses a malformed body with INVALID_INPUT before any lookup', async () => {
    for (const bad of [
      null,
      {},
      { loginId: 'groom' },
      { loginId: 'groom', password: 5 },
      { loginId: 'groom', password: 'x', extra: 1 },
    ]) {
      expect(await access.login(bad)).toMatchObject({
        ok: false,
        error: { code: 'INVALID_INPUT' },
      });
    }
    expect(vi.mocked(password.verifyPassword)).not.toHaveBeenCalled();
  });

  it('logout revokes the session, succeeds without a cookie, and clean-up removes finished rows', async () => {
    const result = await login('groom');
    if (!result.ok) throw new Error(result.error.code);
    expect(await access.logout(cookieOf(result.value.secret))).toEqual({
      ok: true,
      value: undefined,
    });
    expect(await access.logout({ headers: {} })).toEqual({ ok: true, value: undefined });
    expect(await access.requireAdmin(cookieOf(result.value.secret))).toMatchObject({
      error: { code: 'NOT_ADMIN' },
    });
    await login('ghost');
    clock.advance(15 * MIN);
    expect(await access.cleanUp()).toEqual({ ok: true, value: { sessions: 1, throttles: 1 } });
  });

  const throttleKeys = async () =>
    (
      await db.query<{ login_id_key: string }>(
        'SELECT login_id_key FROM admin_login_throttle ORDER BY login_id_key',
      )
    ).rows.map((r) => r.login_id_key);

  it('a 65-character login id is INVALID_LOGIN with no lock record and no comparison; 64 is counted (BR1.1)', async () => {
    expect(await login('g'.repeat(65), 'wrong-password!!')).toEqual(
      await login('nobody', 'wrong-password!!'),
    );
    expect(vi.mocked(password.verifyPassword)).toHaveBeenCalledTimes(1);
    expect(await throttleKeys()).toEqual(['nobody']);
    // Five more 65-character tries never lock anything.
    for (let i = 0; i < 5; i += 1) {
      expect(await login(` ${'G'.repeat(65)} `, 'wrong-password!!')).toMatchObject({
        error: { code: 'INVALID_LOGIN' },
      });
    }
    expect(await throttleKeys()).toEqual(['nobody']);
    expect(await login('g'.repeat(64), 'wrong-password!!')).toMatchObject({
      error: { code: 'INVALID_LOGIN' },
    });
    expect(await throttleKeys()).toEqual(['g'.repeat(64), 'nobody']);
  });

  it('with two comparisons running, a third login is LOGIN_BUSY, uncounted, and logged without the id (BR1.1)', async () => {
    const gates: Array<() => void> = [];
    const original = await vi.importActual<typeof import('../../server/access/password')>(
      '../../server/access/password',
    );
    const held = (stored: string, typed: string) =>
      new Promise<void>((resolve) => gates.push(resolve)).then(() =>
        original.verifyPassword(stored, typed),
      );
    vi.mocked(password.verifyPassword).mockImplementationOnce(held).mockImplementationOnce(held);

    const first = login('groom', 'wrong-password!!');
    const second = login('ghost', 'wrong-password!!');
    await vi.waitFor(() => expect(gates).toHaveLength(2));

    const busy = await login('groom');
    expect(busy).toMatchObject({ ok: false, error: { code: 'LOGIN_BUSY', retryable: true } });
    expect(vi.mocked(password.verifyPassword)).toHaveBeenCalledTimes(2);

    for (const open of gates) open();
    expect(await first).toMatchObject({ error: { code: 'INVALID_LOGIN' } });
    expect(await second).toMatchObject({ error: { code: 'INVALID_LOGIN' } });
    const counts = await db.query<{ login_id_key: string; failed_count: number }>(
      'SELECT login_id_key, failed_count FROM admin_login_throttle ORDER BY login_id_key',
    );
    expect(counts.rows.map((r) => [r.login_id_key, Number(r.failed_count)])).toEqual([
      ['ghost', 1],
      ['groom', 1],
    ]);

    // The gate is free again once the two finished.
    expect((await login('groom')).ok).toBe(true);
    const busyLine = logger.lines.find((l) => l.obj.event === 'admin.login_busy');
    expect(busyLine?.obj).toEqual({ event: 'admin.login_busy', code: 'LOGIN_BUSY' });
  });

  it('never logs the password, the secret or the typed login id', async () => {
    const result = await login('groom');
    await login('Typed-Login-Id', 'wrong-password!!');
    for (let i = 0; i < 5; i += 1) await login('groom', 'wrong-password!!');
    if (!result.ok) throw new Error(result.error.code);
    const text = JSON.stringify(logger.lines);
    for (const hidden of [
      secret,
      result.value.secret,
      'Typed-Login-Id',
      'typed-login-id',
      'groom',
      'wrong-password!!',
    ]) {
      expect(text).not.toContain(hidden);
    }
    expect(logger.events()).toEqual(
      expect.arrayContaining(['admin.login_succeeded', 'admin.login_failed', 'admin.login_locked']),
    );
  });
});
