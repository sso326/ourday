// Admin account commands (BR1.7, cicd-pipeline.md 운영 작업): create, password change, unlock.
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  changeAdminPassword,
  createAdminAccount,
  unlockAdminLogin,
  type AccountCommandDeps,
} from '../../server/access/account-commands';
import { createAdminAccess, type AdminAccess } from '../../server/access/admin-access';
import { createCapturingLogger, type CapturingLogger } from '../support/capturing-logger';
import { ManualClock } from '../support/manual-clock';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

const FAST = { N: 1024, r: 8, p: 1, keyLength: 32 };
/** Throwaway passwords that live only in the test database. */
const pw = () => `pw-${randomUUID()}`;

describe('admin account commands', () => {
  let db: TestDatabase;
  let clock: ManualClock;
  let logger: CapturingLogger;
  let deps: AccountCommandDeps;
  let access: AdminAccess;

  beforeEach(async () => {
    db = await createTestDatabase();
    clock = new ManualClock();
    logger = createCapturingLogger();
    deps = { db, clock, hashParams: FAST, logger };
    access = createAdminAccess({ db, clock, hashParams: FAST });
  });
  afterEach(async () => {
    await db.close();
  });

  const create = (loginId: string, password = pw()) =>
    createAdminAccount(deps, { loginId, displayName: '관리자', password });

  it('creates an account that can log in', async () => {
    const password = pw();
    const created = await create('bride', password);
    if (!created.ok) throw new Error(created.error.code);
    expect(await access.login({ loginId: 'BRIDE', password })).toMatchObject({
      ok: true,
      value: { adminId: created.value.adminId },
    });
    expect(logger.events()).toContain('admin.account_created');
    expect(JSON.stringify(logger.lines)).not.toContain(password);
  });

  it('refuses a third account and changes nothing', async () => {
    expect((await create('bride')).ok).toBe(true);
    expect((await create('groom')).ok).toBe(true);
    expect(await create('third')).toMatchObject({
      ok: false,
      error: { code: 'TOO_MANY_ACCOUNTS' },
    });
    const n = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM admin_account');
    expect(Number(n.rows[0]?.n)).toBe(2);
  });

  it('refuses two accounts at once from making a third', async () => {
    expect((await create('bride')).ok).toBe(true);
    const results = await Promise.all([create('groom'), create('other')]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toMatchObject({ error: { code: 'TOO_MANY_ACCOUNTS' } });
  });

  it('refuses an 11-character password and accepts 12', async () => {
    expect(await create('bride', 'a'.repeat(11))).toMatchObject({
      ok: false,
      error: { code: 'PASSWORD_TOO_SHORT' },
    });
    expect((await create('bride', 'a'.repeat(12))).ok).toBe(true);
  });

  it('refuses a login id that folds to an existing one', async () => {
    expect((await create('Groom')).ok).toBe(true);
    expect(await create(' GROOM ')).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE_LOGIN_ID' },
    });
  });

  it('refuses a bad login id or display name', async () => {
    expect(await create('ab')).toMatchObject({ ok: false, error: { code: 'INVALID_LOGIN_ID' } });
    expect(
      await createAdminAccount(deps, { loginId: 'bride', displayName: ' ', password: pw() }),
    ).toMatchObject({
      ok: false,
      error: { code: 'INVALID_DISPLAY_NAME' },
    });
  });

  it('changing the password ends every session of that account and the new one works', async () => {
    const oldPassword = pw();
    const created = await create('bride', oldPassword);
    if (!created.ok) throw new Error(created.error.code);
    const sessions = await Promise.all([
      access.login({ loginId: 'bride', password: oldPassword }),
      access.login({ loginId: 'bride', password: oldPassword }),
    ]);
    const newPassword = pw();
    expect(await changeAdminPassword(deps, { loginId: 'Bride', password: newPassword })).toEqual({
      ok: true,
      value: { adminId: created.value.adminId, revokedSessions: 2 },
    });
    for (const s of sessions) {
      if (!s.ok) throw new Error(s.error.code);
      expect(
        await access.requireAdmin({ headers: { cookie: `ourday_admin=${s.value.secret}` } }),
      ).toMatchObject({ ok: false, error: { code: 'NOT_ADMIN' } });
    }
    expect(await access.login({ loginId: 'bride', password: oldPassword })).toMatchObject({
      ok: false,
    });
    expect((await access.login({ loginId: 'bride', password: newPassword })).ok).toBe(true);
    expect(await changeAdminPassword(deps, { loginId: 'nobody', password: pw() })).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
  });

  it('unlock lets a locked admin log in at once and logs admin.login_unlocked without the login id', async () => {
    const password = pw();
    const created = await create('groom', password);
    if (!created.ok) throw new Error(created.error.code);
    for (let i = 0; i < 5; i += 1)
      await access.login({ loginId: 'groom', password: 'wrong-password!!' });
    expect(await access.login({ loginId: 'groom', password })).toMatchObject({
      error: { code: 'LOCKED' },
    });

    expect(await unlockAdminLogin(deps, { loginId: 'Groom', reason: '결혼식 당일' })).toEqual({
      ok: true,
      value: { adminId: created.value.adminId, cleared: true },
    });
    expect((await access.login({ loginId: 'groom', password })).ok).toBe(true);
    const line = logger.lines.find((l) => l.obj.event === 'admin.login_unlocked');
    expect(line?.obj).toMatchObject({
      adminId: created.value.adminId,
      cleared: true,
      reason: '결혼식 당일',
    });
    expect(JSON.stringify(line)).not.toMatch(/groom/i);
    expect(await unlockAdminLogin(deps, { loginId: 'nobody' })).toMatchObject({
      error: { code: 'NOT_FOUND' },
    });
  });
});
