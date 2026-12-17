// Who may call what (BR7.1, BR7.2, BR3.1, BR3.2, BR5.1; AC6.1.4, AC6.3.2, AC7.1.2).
// Every admin route refuses a guest cookie, no cookie and an ended session; writes refuse
// another origin; the guest frame needs guest access; production without FES is blocked.
import { afterEach, describe, expect, it } from 'vitest';
import { catalogWithout, readsCatalog } from '../support/asset-list';
import { PREVIEW_ENV, PRODUCTION_ENV } from '../support/env';
import {
  adminCookie,
  call,
  errorCodeOf,
  guestFrame,
  heartbeat,
  OTHER_ORIGIN,
  registerGuest,
  startFestival,
  startTestServer,
  type TestServer,
} from '../support/test-server';
import { connectSocket } from '../support/ws-client';

let server: TestServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

/** U3's admin session lasts 60 days (U3 BR1.3); this is just past it. */
const SESSION_OVER_MS = 60 * 24 * 60 * 60 * 1000 + 1;

const ADMIN_ROUTES = [
  ['GET', '/admin/api/venue/frame'],
  ['POST', '/admin/api/venue/heartbeat'],
  ['GET', '/admin/api/festival/status'],
  ['POST', '/admin/api/festival/start'],
] as const;

describe('admin routes', () => {
  it('refuse a guest cookie with NOT_ADMIN (403)', async () => {
    server = await startTestServer();
    const guest = await registerGuest(server, '수아');
    for (const [method, path] of ADMIN_ROUTES) {
      const result = await call(server, method, path, { cookie: guest.cookie });
      expect([path, result.status, errorCodeOf(result)]).toEqual([path, 403, 'NOT_ADMIN']);
    }
  });

  it('refuse a request with no cookie with NOT_ADMIN', async () => {
    server = await startTestServer();
    for (const [method, path] of ADMIN_ROUTES) {
      expect(errorCodeOf(await call(server, method, path, {}))).toBe('NOT_ADMIN');
    }
  });

  it('refuse an ended session (SESSION_EXPIRED, 401) once the 60-day session is over', async () => {
    server = await startTestServer();
    const { cookie } = await adminCookie(server);
    server.clock.advance(SESSION_OVER_MS);
    for (const [method, path] of ADMIN_ROUTES) {
      const result = await call(server, method, path, { cookie });
      expect([path, result.status, errorCodeOf(result)]).toEqual([path, 401, 'SESSION_EXPIRED']);
    }
  });

  it('writes refuse another origin or no origin with FORBIDDEN_ORIGIN; reads do not check it', async () => {
    server = await startTestServer();
    const { cookie } = await adminCookie(server);
    for (const origin of [OTHER_ORIGIN, null]) {
      const start = await call(server, 'POST', '/admin/api/festival/start', { cookie, origin });
      expect(start.status).toBe(403);
      expect(errorCodeOf(start)).toBe('FORBIDDEN_ORIGIN');
      expect(errorCodeOf(await heartbeat(server, cookie, origin))).toBe('FORBIDDEN_ORIGIN');
    }
    const status = await call(server, 'GET', '/admin/api/festival/status', {
      cookie,
      origin: null,
    });
    expect(status.status).toBe(200);
    const state = await server.composed.u3.gardenState.getGardenState();
    expect(state.ok && state.value.mode).toBe('normal');
  });
});

describe('the venue page and the venue socket', () => {
  it('/admin/venue sends a guest, no cookie and an ended session to the login page', async () => {
    server = await startTestServer();
    const guest = await registerGuest(server, '수아');
    const { cookie } = await adminCookie(server);
    for (const c of [guest.cookie, null]) {
      const page = await call(server, 'GET', '/admin/venue', { cookie: c, origin: null });
      expect(page.status).toBe(302);
      expect(page.headers.location).toBe('/admin');
    }
    server.clock.advance(SESSION_OVER_MS);
    const expired = await call(server, 'GET', '/admin/venue', { cookie, origin: null });
    expect(expired.status).toBe(302);
  });

  it('/admin/ws/garden refuses an ended admin session', async () => {
    server = await startTestServer();
    const { cookie } = await adminCookie(server);
    server.clock.advance(SESSION_OVER_MS);
    const client = connectSocket(server.venueWsUrl, { cookie });
    const closed = await client.waitFor(
      (m) => m.type === 'sessionClosed' && m.payload?.reason === 'NOT_AUTHORIZED',
    );
    expect(closed).toBeTruthy();
    await client.closed;
  });
});

describe('the guest frame', () => {
  it('needs guest access: no cookie, an admin cookie and a revoked guest are refused', async () => {
    server = await startTestServer();
    const { cookie } = await adminCookie(server);
    expect(errorCodeOf(await guestFrame(server, null))).toBe('NO_CREDENTIAL');
    expect((await guestFrame(server, { cookie })).status).toBe(401);
    const guest = await registerGuest(server, '수아');
    const revoked = await server.composed.u1.identity.revokeCredentials(guest.guestId);
    expect(revoked.ok).toBe(true);
    expect(errorCodeOf(await guestFrame(server, guest))).toBe('CREDENTIAL_REVOKED');
  });
});

describe('readiness (BR5.1)', () => {
  it('production without FES-001 answers FESTIVAL_NOT_READY; preview without FES starts', async () => {
    server = await startTestServer({
      env: PRODUCTION_ENV,
      readCatalog: readsCatalog(catalogWithout('FES-001')),
    });
    let { cookie } = await adminCookie(server);
    expect(errorCodeOf(await startFestival(server, cookie))).toBe('FESTIVAL_NOT_READY');
    await server.close();

    server = await startTestServer({
      env: PREVIEW_ENV,
      readCatalog: readsCatalog(catalogWithout('FES-001', 'FES-002', 'FES-003')),
    });
    ({ cookie } = await adminCookie(server));
    expect((await startFestival(server, cookie)).status).toBe(200);
  });
});
