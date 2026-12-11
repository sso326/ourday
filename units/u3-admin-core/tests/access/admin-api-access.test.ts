// Access control for every admin API (AC6.1.4, AC7.1.2, AC8.1.2, AC8.1.3, BR1.4, BR1.5, BR1.9).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ok } from '@contracts/common';
import {
  adminCall,
  createAdmin,
  errorCodeOf,
  loginAdmin,
  OTHER_ORIGIN,
  registerGuest,
  sendHttp,
  startTestServer,
  type TestGuest,
  type TestServer,
} from '../support/test-server';

const SIXTY_DAYS_MS = 60 * 24 * 60 * 60 * 1000;

type Call = ['GET' | 'POST', string, unknown];

describe('admin API access', () => {
  let server: TestServer;
  let guest: TestGuest;
  let counted: number;
  let writes: Call[];
  let reads: Call[];

  beforeEach(async () => {
    server = await startTestServer();
    guest = await registerGuest(server, '하객하나');
    counted = 0;
    server.composed.u3.recordCounts.registerGuestRecordCount({
      id: 'flowers',
      order: 40,
      label: '꽃',
      countByGuest: async () => {
        counted += 1;
        return ok({});
      },
    });
    vi.spyOn(server.composed.u1.identity, 'listGuests');
    for (const step of server.composed.u1.deletionSteps) {
      vi.spyOn(step, 'deleteOne');
    }
    writes = [
      ['POST', '/admin/api/garden/mode', { to: 'festival' }],
      ['POST', '/admin/api/garden/mode/undo', {}],
      ['POST', '/admin/api/garden/photo-uploads', { open: true }],
      ['POST', '/admin/api/deletions', { guestId: guest.guestId, requestedOn: null }],
    ];
    reads = [
      ['GET', '/admin/api/me', undefined],
      ['GET', '/admin/api/summary', undefined],
      ['GET', '/admin/api/guests', undefined],
      ['GET', '/admin/api/deletions', undefined],
    ];
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    await server.close();
  });

  async function expectAllRefused(
    calls: Call[],
    options: { cookie?: string | null; origin?: string | null },
    code: string,
    status: number,
  ) {
    for (const [method, path, body] of calls) {
      const result = await adminCall(server, method, path, { ...options, body });
      expect(result.status, `${method} ${path}`).toBe(status);
      expect(errorCodeOf(result), `${method} ${path}`).toBe(code);
      expect(result.headers['cache-control']).toBe('no-store');
    }
  }

  function expectNothingRan() {
    expect(server.composed.u1.identity.listGuests).not.toHaveBeenCalled();
    for (const step of server.composed.u1.deletionSteps)
      expect(step.deleteOne).not.toHaveBeenCalled();
    expect(counted).toBe(0);
  }

  async function expectGardenUntouched() {
    const state = await server.composed.u3.gardenState.getGardenState();
    expect(state).toMatchObject({ ok: true, value: { mode: 'normal', photoUploadsOpen: false } });
  }

  it('refuses every admin API without a cookie and with a guest cookie, before doing anything', async () => {
    for (const cookie of [null, guest.cookie]) {
      await expectAllRefused([...writes, ...reads], { cookie }, 'NOT_ADMIN', 403);
    }
    expectNothingRan();
    await expectGardenUntouched();
  });

  it('refuses with SESSION_EXPIRED once the 60-day session is over, and clears the cookie', async () => {
    const cookie = await loginAdmin(server, await createAdmin(server));
    server.clock.advance(SIXTY_DAYS_MS);
    await expectAllRefused([...writes, ...reads], { cookie }, 'SESSION_EXPIRED', 401);
    const one = await adminCall(server, 'GET', '/admin/api/me', { cookie });
    expect(String(one.headers['set-cookie'])).toMatch(/^ourday_admin=;.*Max-Age=0/);
    expectNothingRan();
    await expectGardenUntouched();
  });

  it('refuses with NOT_ADMIN after logout (revoked session)', async () => {
    const cookie = await loginAdmin(server, await createAdmin(server));
    expect((await adminCall(server, 'POST', '/admin/api/logout', { cookie })).status).toBe(200);
    await expectAllRefused([...writes, ...reads], { cookie }, 'NOT_ADMIN', 403);
    expectNothingRan();
  });

  it('refuses writes from another origin or with no Origin, even with a live admin session', async () => {
    const cookie = await loginAdmin(server, await createAdmin(server));
    for (const origin of [OTHER_ORIGIN, null, 'null']) {
      await expectAllRefused(writes, { cookie, origin }, 'NOT_ADMIN', 403);
    }
    expectNothingRan();
    await expectGardenUntouched();
    // Reads do not change anything and need no Origin.
    expect((await adminCall(server, 'GET', '/admin/api/me', { cookie, origin: null })).status).toBe(
      200,
    );
  });

  it('refuses a cross-origin login and logout', async () => {
    const admin = await createAdmin(server);
    const login = await adminCall(server, 'POST', '/admin/api/login', {
      origin: OTHER_ORIGIN,
      body: { loginId: admin.loginId, password: admin.password },
    });
    expect(login.status).toBe(403);
    expect(login.headers['set-cookie']).toBeUndefined();
    const cookie = await loginAdmin(server, admin);
    expect(
      (await adminCall(server, 'POST', '/admin/api/logout', { cookie, origin: OTHER_ORIGIN }))
        .status,
    ).toBe(403);
    expect((await adminCall(server, 'GET', '/admin/api/me', { cookie })).status).toBe(200);
  });

  it('runs the work once the admin check passes', async () => {
    const cookie = await loginAdmin(server, await createAdmin(server));
    expect((await adminCall(server, 'GET', '/admin/api/guests', { cookie })).status).toBe(200);
    expect(server.composed.u1.identity.listGuests).toHaveBeenCalledTimes(1);
    expect(counted).toBe(1);
  });

  it('has no sign-up, password reset or account change path (404)', async () => {
    const cookie = await loginAdmin(server, await createAdmin(server));
    for (const path of [
      '/admin/api/signup',
      '/admin/api/accounts',
      '/admin/api/password',
      '/admin/api/password-reset',
    ]) {
      expect((await adminCall(server, 'POST', path, { cookie, body: {} })).status, path).toBe(404);
      expect((await sendHttp(`${server.baseUrl}${path}`)).status, path).toBe(404);
    }
  });
});
