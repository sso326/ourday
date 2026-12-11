// C6 requireAdmin (owner U3): pass, NOT_ADMIN, SESSION_EXPIRED, guest cookie refused, store failure (BR1.4).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ADMIN_ACCESS_ERRORS } from '@contracts/admin-access';
import { createAdminAccess } from '../../server/access/admin-access';
import { ManualClock } from '../support/manual-clock';
import { createFailingDatabase } from '../support/test-db';
import {
  adminCall,
  createAdmin,
  loginAdmin,
  registerGuest,
  startTestServer,
  TEST_HASH_PARAMS,
  type TestAdmin,
  type TestServer,
} from '../support/test-server';

const SIXTY_DAYS_MS = 60 * 24 * 60 * 60 * 1000;

describe('C6 requireAdmin', () => {
  let server: TestServer;
  let admin: TestAdmin;
  const requireAdmin = (cookie?: string) =>
    server.composed.u3.adminAccess.requireAdmin({ headers: cookie ? { cookie } : {} });

  beforeEach(async () => {
    server = await startTestServer();
    admin = await createAdmin(server);
  });
  afterEach(async () => {
    await server.close();
  });

  it('passes with a live admin session and returns only the adminId', async () => {
    const cookie = await loginAdmin(server, admin);
    expect(await requireAdmin(cookie)).toEqual({ ok: true, value: { adminId: admin.adminId } });
  });

  it('reads the admin cookie among other cookies', async () => {
    const cookie = await loginAdmin(server, admin);
    const result = await requireAdmin(`ourday_guest=abc; ${cookie}; theme=light`);
    expect(result).toEqual({ ok: true, value: { adminId: admin.adminId } });
  });

  it('is NOT_ADMIN without a cookie, with an unknown secret, or with an empty value', async () => {
    for (const cookie of [undefined, 'ourday_admin=not-a-real-secret', 'ourday_admin=']) {
      const result = await requireAdmin(cookie);
      expect(result).toMatchObject({
        ok: false,
        error: { code: ADMIN_ACCESS_ERRORS.NOT_ADMIN, retryable: false },
      });
    }
  });

  it('is NOT_ADMIN after logout (revoked session)', async () => {
    const cookie = await loginAdmin(server, admin);
    const out = await adminCall(server, 'POST', '/admin/api/logout', { cookie });
    expect(out.status).toBe(200);
    expect(await requireAdmin(cookie)).toMatchObject({ ok: false, error: { code: 'NOT_ADMIN' } });
  });

  it('is SESSION_EXPIRED from exactly 60 days after login, and passes just before', async () => {
    const cookie = await loginAdmin(server, admin);
    server.clock.advance(SIXTY_DAYS_MS - 1);
    expect((await requireAdmin(cookie)).ok).toBe(true);
    server.clock.advance(1);
    expect(await requireAdmin(cookie)).toMatchObject({
      ok: false,
      error: { code: ADMIN_ACCESS_ERRORS.SESSION_EXPIRED, retryable: false },
    });
  });

  it('never passes with a guest credential, even when it is put in the admin cookie', async () => {
    const guest = await registerGuest(server, '하객하나');
    expect(await requireAdmin(guest.cookie)).toMatchObject({
      ok: false,
      error: { code: 'NOT_ADMIN' },
    });
    const secret = guest.cookie.split('=')[1] ?? '';
    expect(await requireAdmin(`ourday_admin=${secret}`)).toMatchObject({
      ok: false,
      error: { code: 'NOT_ADMIN' },
    });
  });

  it('is INTERNAL (retryable) and never passes when the store cannot be reached', async () => {
    const access = createAdminAccess({
      db: createFailingDatabase(),
      clock: new ManualClock(),
      hashParams: TEST_HASH_PARAMS,
    });
    const result = await access.requireAdmin({ headers: { cookie: 'ourday_admin=anything' } });
    expect(result).toMatchObject({ ok: false, error: { code: 'INTERNAL', retryable: true } });
  });
});
