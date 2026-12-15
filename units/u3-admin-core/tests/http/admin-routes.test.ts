// Admin routes: answer shapes, cookie attributes, bad input, body limit (BR1.3, BR1.9, functional-spec "U3 관리 API").
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { err, ok } from '@contracts/common';
import * as password from '../../server/access/password';
import {
  adminCall,
  createAdmin,
  errorCodeOf,
  firstSetCookie,
  loginAdmin,
  registerGuest,
  sendHttp,
  startTestServer,
  valueOf,
  type TestAdmin,
  type TestServer,
} from '../support/test-server';

/** While `gate` is set, slow password comparisons wait for it (LOGIN_BUSY test only). */
const held = vi.hoisted(() => ({ gate: null as Promise<void> | null }));

vi.mock('../../server/access/password', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../server/access/password')>();
  return {
    ...original,
    verifyPassword: vi.fn(async (stored: string, typed: string) => {
      if (held.gate) await held.gate;
      return original.verifyPassword(stored, typed);
    }),
  };
});

describe('admin routes', () => {
  let server: TestServer;
  let admin: TestAdmin;
  let cookie: string;

  beforeEach(async () => {
    server = await startTestServer({ clockStart: '2027-02-27T05:00:00.000Z' });
    admin = await createAdmin(server, { displayName: '신부' });
    cookie = await loginAdmin(server, admin);
  });
  afterEach(async () => {
    held.gate = null;
    await server.close();
  });

  it('answers LOGIN_BUSY with 429, retryable, no cookie, while two comparisons run (BR1.1)', async () => {
    let release: () => void = () => undefined;
    held.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.mocked(password.verifyPassword).mockClear();
    const login = (typed: string) =>
      adminCall(server, 'POST', '/admin/api/login', {
        body: { loginId: admin.loginId, password: typed },
      });
    try {
      const running = [login('nope-nope-nope'), login('nope-nope-nope')];
      await vi.waitFor(() => expect(vi.mocked(password.verifyPassword)).toHaveBeenCalledTimes(2));
      const busy = await login(admin.password);
      expect(busy.status).toBe(429);
      expect(busy.json).toEqual({
        ok: false,
        error: {
          code: 'LOGIN_BUSY',
          retryable: true,
          message: 'too many logins are being checked; try again shortly',
        },
      });
      expect(busy.headers['set-cookie']).toBeUndefined();
      expect(busy.headers['cache-control']).toBe('no-store');
      release();
      await Promise.all(running);
    } finally {
      release();
      held.gate = null;
    }
  });

  it('a Festival end 30 s after the start answers the cancelled start: no end time, no undo (BR2.3)', async () => {
    await adminCall(server, 'POST', '/admin/api/garden/mode', { cookie, body: { to: 'festival' } });
    server.clock.advance(30_000);
    const ended = await adminCall(server, 'POST', '/admin/api/garden/mode', {
      cookie,
      body: { to: 'normal' },
    });
    expect(valueOf(ended)).toMatchObject({
      mode: 'normal',
      festivalEndedAt: null,
      undoableUntil: null,
    });
    const undo = await adminCall(server, 'POST', '/admin/api/garden/mode/undo', {
      cookie,
      body: {},
    });
    expect([undo.status, errorCodeOf(undo)]).toEqual([409, 'UNDO_WINDOW_CLOSED']);
  });

  it('answers a deletion and the deletion list with stepsSkipped, and nothing that names the guest (BR4.2, BR4.6)', async () => {
    const guest = await registerGuest(server, '건너뜀확인');
    const removed = await adminCall(server, 'POST', '/admin/api/deletions', {
      cookie,
      body: { guestId: guest.guestId, requestedOn: null },
    });
    const value = valueOf<Record<string, unknown>>(removed);
    expect(Object.keys(value).sort()).toEqual(['deletionId', 'stepsDone', 'stepsSkipped']);
    // U4's step is composed; U5's photo step is not yet.
    expect(value.stepsSkipped).toEqual(['photos.photos']);

    const listed = valueOf<{ records: Array<Record<string, unknown>> }>(
      await adminCall(server, 'GET', '/admin/api/deletions', { cookie }),
    );
    expect(Object.keys(listed.records[0] ?? {}).sort()).toEqual([
      'completedAt',
      'deletionId',
      'failedStep',
      'overSevenDays',
      'requestedOn',
      'scope',
      'startedAt',
      'stepsDone',
      'stepsSkipped',
      'subjectGuestId',
    ]);
    expect(listed.records[0]?.stepsSkipped).toEqual(['photos.photos']);
    expect(JSON.stringify(listed)).not.toContain('건너뜀확인');
  });

  it('sets the admin cookie with every BR1.3 attribute and keeps the secret out of the body', async () => {
    const result = await adminCall(server, 'POST', '/admin/api/login', {
      body: { loginId: admin.loginId, password: admin.password },
    });
    const setCookie = firstSetCookie(result) ?? '';
    expect(setCookie).toMatch(/^ourday_admin=[A-Za-z0-9_-]{43}; /);
    for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/admin', 'Max-Age=5184000']) {
      expect(setCookie).toContain(part);
    }
    expect(setCookie).not.toMatch(/Domain=/i);
    const secret = setCookie.split(';')[0]?.split('=')[1] ?? '';
    expect(result.text).not.toContain(secret);
    expect(result.json).toEqual({
      ok: true,
      value: { adminId: admin.adminId, displayName: '신부' },
    });
    expect(result.headers['cache-control']).toBe('no-store');
  });

  it('answers INVALID_LOGIN (401) and then LOCKED (429) on the 5th failure', async () => {
    const wrong = () =>
      adminCall(server, 'POST', '/admin/api/login', {
        body: { loginId: admin.loginId, password: 'nope-nope-nope' },
      });
    for (let i = 0; i < 4; i += 1) {
      const r = await wrong();
      expect([r.status, errorCodeOf(r)]).toEqual([401, 'INVALID_LOGIN']);
      expect(r.headers['set-cookie']).toBeUndefined();
    }
    const locked = await wrong();
    expect([locked.status, errorCodeOf(locked)]).toEqual([429, 'LOCKED']);
  });

  it('serves the admin page with no-store and no framing', async () => {
    const page = await sendHttp(`${server.baseUrl}/admin`);
    expect(page.status).toBe(200);
    expect(page.headers['cache-control']).toBe('no-store');
    expect(page.headers['x-frame-options']).toBe('DENY');
    expect(page.text).toContain('admin-root');
  });

  it('returns the summary, the new garden state and the guest list in their shapes', async () => {
    const guest = await registerGuest(server, '민지');
    server.composed.u3.recordCounts.registerGuestRecordCount({
      id: 'flowers',
      order: 40,
      label: '꽃',
      countByGuest: async () => ok({ [guest.guestId]: 2 }),
    });
    server.composed.u3.recordCounts.registerGuestRecordCount({
      id: 'photos',
      order: 50,
      label: '사진',
      countByGuest: async () => err('INTERNAL', 'down', true),
    });
    expect(valueOf(await adminCall(server, 'GET', '/admin/api/summary', { cookie }))).toEqual({
      mode: 'normal',
      photoUploadsOpen: false,
      modeChangedAt: '2027-02-27T05:00:00.000Z',
      undoableUntil: null,
      guestsPresent: 0,
    });
    const changed = await adminCall(server, 'POST', '/admin/api/garden/mode', {
      cookie,
      body: { to: 'festival' },
    });
    expect(valueOf(changed)).toMatchObject({
      mode: 'festival',
      undoableUntil: '2027-02-27T05:01:00.000Z',
    });
    const undone = await adminCall(server, 'POST', '/admin/api/garden/mode/undo', {
      cookie,
      body: {},
    });
    expect(valueOf(undone)).toMatchObject({ mode: 'normal' });
    // `flowers-messages` is U4's real composed column (order 40, ties sort by id); this guest
    // has planted nothing, so it counts 0. `flowers` and `photos` are this test's stand-ins.
    expect(valueOf(await adminCall(server, 'GET', '/admin/api/guests', { cookie }))).toEqual({
      columns: [
        { id: 'flowers', label: '꽃' },
        { id: 'flowers-messages', label: '꽃·메시지' },
        { id: 'photos', label: '사진' },
      ],
      partial: true,
      guests: [
        {
          guestId: guest.guestId,
          nickname: '민지',
          createdAt: '2027-02-27T05:00:00.000Z',
          counts: { flowers: 2, 'flowers-messages': 0, photos: null },
        },
      ],
    });
  });

  it('logout clears the cookie, answers ok, and the old cookie no longer works', async () => {
    const out = await adminCall(server, 'POST', '/admin/api/logout', { cookie });
    expect(out.json).toEqual({ ok: true, value: null });
    expect(firstSetCookie(out)).toMatch(/^ourday_admin=; .*Path=\/admin; Max-Age=0/);
    expect(errorCodeOf(await adminCall(server, 'GET', '/admin/api/me', { cookie }))).toBe(
      'NOT_ADMIN',
    );
    expect((await adminCall(server, 'POST', '/admin/api/logout', {})).status).toBe(200);
  });

  it('refuses bad input with INVALID_INPUT (400) and changes nothing', async () => {
    const bad: Array<[string, object | string]> = [
      ['/admin/api/garden/mode', { to: 'party' }],
      ['/admin/api/garden/mode', { to: 'festival', extra: true }],
      ['/admin/api/garden/photo-uploads', { open: 'yes' }],
      ['/admin/api/garden/mode/undo', { force: true }],
      ['/admin/api/deletions', { requestedOn: null }],
      ['/admin/api/deletions', { guestId: 'g', requestedOn: null, scope: 'all' }],
      ['/admin/api/login', { loginId: admin.loginId }],
      ['/admin/api/garden/mode', '{"to":'],
    ];
    for (const [path, body] of bad) {
      const result = await adminCall(server, 'POST', path, {
        cookie,
        ...(typeof body === 'string' ? { rawBody: body } : { body }),
      });
      expect([result.status, errorCodeOf(result)], path).toEqual([400, 'INVALID_INPUT']);
    }
    const state = await server.composed.u3.gardenState.getGardenState();
    expect(state).toMatchObject({ ok: true, value: { mode: 'normal', photoUploadsOpen: false } });
  });

  it('refuses a body over 4 KB with 413 INVALID_INPUT, and only after the admin check', async () => {
    const rawBody = JSON.stringify({ to: 'festival', pad: 'x'.repeat(5000) });
    const big = await adminCall(server, 'POST', '/admin/api/garden/mode', { cookie, rawBody });
    expect([big.status, errorCodeOf(big)]).toEqual([413, 'INVALID_INPUT']);
    const anonymous = await adminCall(server, 'POST', '/admin/api/garden/mode', { rawBody });
    expect([anonymous.status, errorCodeOf(anonymous)]).toEqual([403, 'NOT_ADMIN']);
  });

  it('answers MODE_TRANSITION_NOT_ALLOWED and UNDO_WINDOW_CLOSED with 409, NOT_FOUND with 404', async () => {
    const memory = await adminCall(server, 'POST', '/admin/api/garden/mode', {
      cookie,
      body: { to: 'memory' },
    });
    expect([memory.status, errorCodeOf(memory)]).toEqual([409, 'MODE_TRANSITION_NOT_ALLOWED']);
    const undo = await adminCall(server, 'POST', '/admin/api/garden/mode/undo', {
      cookie,
      body: {},
    });
    expect([undo.status, errorCodeOf(undo)]).toEqual([409, 'UNDO_WINDOW_CLOSED']);
    const missing = await adminCall(server, 'POST', '/admin/api/deletions', {
      cookie,
      body: { guestId: 'no-such-guest', requestedOn: null },
    });
    expect([missing.status, errorCodeOf(missing)]).toEqual([404, 'NOT_FOUND']);
  });
});
