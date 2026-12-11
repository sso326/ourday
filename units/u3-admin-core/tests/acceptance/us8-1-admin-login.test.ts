// US8.1 관리자로 로그인하기 (AC8.1.1-AC8.1.3)
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminConsoleApi } from '../../client/admin-api';
import { AdminLoginScreen } from '../../client/login/AdminLoginScreen';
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
  type TestServer,
} from '../support/test-server';

/** While `gate` is set, every slow password comparison waits for it (LOGIN_BUSY test only). */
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

async function throttleRows(server: TestServer) {
  const r = await server.db.query<{ login_id_key: string; failed_count: number }>(
    'SELECT login_id_key, failed_count FROM admin_login_throttle ORDER BY login_id_key',
  );
  return r.rows.map((row) => ({ key: row.login_id_key, failed: Number(row.failed_count) }));
}

describe('US8.1 관리자로 로그인하기', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
    held.gate = null;
    vi.mocked(password.verifyPassword).mockClear();
  });
  afterEach(async () => {
    held.gate = null;
    await server.close();
  });

  const tryLogin = (loginId: string, typed: string) =>
    adminCall(server, 'POST', '/admin/api/login', { body: { loginId, password: typed } });

  it('AC8.1.1 Given 관리 화면 주소 When 두 사람의 관리자 계정으로 로그인하면 Then 관리 화면이 열린다', async () => {
    const bride = await createAdmin(server, { loginId: 'bride', displayName: '신부' });
    const groom = await createAdmin(server, { loginId: 'Groom', displayName: '진용' });

    const page = await sendHttp(`${server.baseUrl}/admin`);
    expect(page.status).toBe(200);
    expect(page.headers['content-type']).toMatch(/text\/html/);
    expect(page.text).toContain('admin-root');
    expect(page.text).not.toContain('ourday-boot');

    for (const admin of [bride, groom]) {
      const cookie = await loginAdmin(server, admin);
      const me = valueOf<{ adminId: string; displayName: string }>(
        await adminCall(server, 'GET', '/admin/api/me', { cookie }),
      );
      expect(me).toEqual({ adminId: admin.adminId, displayName: admin.displayName });
      const summary = valueOf<{ mode: string; guestsPresent: number }>(
        await adminCall(server, 'GET', '/admin/api/summary', { cookie }),
      );
      expect(summary).toMatchObject({ mode: 'normal', guestsPresent: 0 });
    }
  });

  it('AC8.1.1 Given 관리자 아이디 When 앞뒤 공백·대문자로 넣어도 Then 같은 계정으로 로그인된다', async () => {
    const admin = await createAdmin(server, { loginId: 'Groom' });
    const cookie = await loginAdmin(server, { loginId: '  gROOM ', password: admin.password });
    expect(cookie).toMatch(/^ourday_admin=/);
  });

  it('AC8.1.1 Given 64자가 넘는 아이디 When 로그인하면 Then 틀린 로그인과 같은 답이고 잠금 기록도 비밀번호 비교도 없다 (BR1.1)', async () => {
    const unknown = await tryLogin('nobody', 'whatever-password');
    vi.mocked(password.verifyPassword).mockClear();

    const tooLong = await tryLogin('a'.repeat(65), 'whatever-password');
    expect(tooLong.status).toBe(401);
    expect(errorCodeOf(tooLong)).toBe('INVALID_LOGIN');
    expect(tooLong.json).toEqual(unknown.json);
    expect(vi.mocked(password.verifyPassword)).not.toHaveBeenCalled();
    expect(await throttleRows(server)).toEqual([{ key: 'nobody', failed: 1 }]);

    // 64 characters is still a login id that is counted.
    const atLimit = await tryLogin('a'.repeat(64), 'whatever-password');
    expect(errorCodeOf(atLimit)).toBe('INVALID_LOGIN');
    expect(await throttleRows(server)).toEqual([
      { key: 'a'.repeat(64), failed: 1 },
      { key: 'nobody', failed: 1 },
    ]);
  });

  it('AC8.1.1 Given 비밀번호 비교 두 개가 도는 중 When 세 번째 로그인을 보내면 Then LOGIN_BUSY이고 실패로 세지 않는다 (BR1.1)', async () => {
    const admin = await createAdmin(server, { loginId: 'bride' });
    let release: () => void = () => undefined;
    held.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    try {
      const first = tryLogin('bride', 'wrong-password-1');
      const second = tryLogin('bride', 'wrong-password-2');
      await vi.waitFor(() => expect(vi.mocked(password.verifyPassword)).toHaveBeenCalledTimes(2));

      // Even the right password is not compared while two comparisons run.
      const busy = await tryLogin('bride', admin.password);
      expect(busy.status).toBe(429);
      expect(busy.json).toMatchObject({
        ok: false,
        error: { code: 'LOGIN_BUSY', retryable: true },
      });
      expect(firstSetCookie(busy)).toBeNull();
      expect(vi.mocked(password.verifyPassword)).toHaveBeenCalledTimes(2);

      release();
      expect((await Promise.all([first, second])).map(errorCodeOf)).toEqual([
        'INVALID_LOGIN',
        'INVALID_LOGIN',
      ]);
    } finally {
      release();
      held.gate = null;
    }
    // Two failures were counted, not three; the busy answer is not a failure.
    expect(await throttleRows(server)).toEqual([{ key: 'bride', failed: 2 }]);
    expect(await loginAdmin(server, admin)).toMatch(/^ourday_admin=/);

    const busyLog = server.logger.lines.find((l) => l.obj.event === 'admin.login_busy');
    expect(busyLog).toBeDefined();
    expect(JSON.stringify(server.logger.lines)).not.toContain('bride');
  });

  it('AC8.1.2 Given 관리 화면 When 계정을 새로 만드는 화면이나 비밀번호 찾기를 찾으면 Then 없다', async () => {
    const paths = [
      '/admin/signup',
      '/admin/register',
      '/admin/password-reset',
      '/admin/forgot-password',
      '/admin/api/signup',
      '/admin/api/register',
      '/admin/api/accounts',
      '/admin/api/password-reset',
      '/admin/api/forgot-password',
    ];
    for (const path of paths) {
      expect((await sendHttp(`${server.baseUrl}${path}`)).status, path).toBe(404);
      const post = await adminCall(server, 'POST', path, { body: { loginId: 'x', password: 'y' } });
      expect(post.status, path).toBe(404);
    }
    const unusedApi = {} as AdminConsoleApi;
    const html = renderToStaticMarkup(
      createElement(AdminLoginScreen, {
        api: unusedApi,
        notice: null,
        onSignedIn: () => undefined,
      }),
    );
    expect(html).not.toMatch(/가입|비밀번호 찾기|<a /);
  });

  it('AC8.1.3 Given 하객 상태이거나 로그인하지 않은 사람 When 모드 전환·업로드 멈추기·하객 삭제를 직접 호출하면 Then 모두 거절된다', async () => {
    const guest = await registerGuest(server, '하객');
    const calls: Array<['GET' | 'POST', string, unknown]> = [
      ['POST', '/admin/api/garden/mode', { to: 'festival' }],
      ['POST', '/admin/api/garden/mode/undo', {}],
      ['POST', '/admin/api/garden/photo-uploads', { open: true }],
      ['GET', '/admin/api/guests', undefined],
      ['POST', '/admin/api/deletions', { guestId: guest.guestId, requestedOn: null }],
      ['GET', '/admin/api/deletions', undefined],
    ];
    for (const cookie of [null, guest.cookie]) {
      for (const [method, path, body] of calls) {
        const result = await adminCall(server, method, path, { cookie, body });
        expect(result.status, `${method} ${path}`).toBe(403);
        expect(errorCodeOf(result)).toBe('NOT_ADMIN');
      }
    }
    // The guest is still there and nothing changed.
    const admin = await createAdmin(server);
    const cookie = await loginAdmin(server, admin);
    const guests = valueOf<{ guests: Array<{ guestId: string }> }>(
      await adminCall(server, 'GET', '/admin/api/guests', { cookie }),
    );
    expect(guests.guests.map((g) => g.guestId)).toEqual([guest.guestId]);
    const summary = valueOf<{ mode: string; photoUploadsOpen: boolean }>(
      await adminCall(server, 'GET', '/admin/api/summary', { cookie }),
    );
    expect(summary).toMatchObject({ mode: 'normal', photoUploadsOpen: false });
  });
});
