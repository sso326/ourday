import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminLoginScreen } from '../../client/login/AdminLoginScreen';
import { ADMIN, createFakeServer, deferred, fail, ok, type FakeServer } from './fixtures';

afterEach(cleanup);

function setup(server: FakeServer, notice: 'SESSION_EXPIRED' | 'NOT_ADMIN' | null = null) {
  const onSignedIn = vi.fn();
  const user = userEvent.setup();
  render(<AdminLoginScreen api={server.api} notice={notice} onSignedIn={onSignedIn} />);
  return {
    user,
    onSignedIn,
    id: screen.getByTestId('login-id-input') as HTMLInputElement,
    pw: screen.getByTestId('password-input') as HTMLInputElement,
    submit: screen.getByTestId('login-submit') as HTMLButtonElement,
  };
}

describe('AdminLoginScreen (A1)', () => {
  it('does not send with an empty field and says which one, tied to the field', async () => {
    const server = createFakeServer();
    const { user, id, submit } = setup(server);
    await user.click(submit);
    expect(screen.getByTestId('login-id-error').textContent).toContain('아이디를 넣어 주세요');
    expect(screen.getByTestId('password-error').textContent).toContain('비밀번호를 넣어 주세요');
    expect(id.getAttribute('aria-describedby')).toBe('admin-login-id-error');
    await user.type(id, 'bride');
    await user.click(submit);
    expect(screen.queryByTestId('login-id-error')).toBeNull();
    expect(server.calls).toEqual([]);
  });

  it('signs in and hands over the admin', async () => {
    const server = createFakeServer();
    server.on('POST', '/login', () => ok(ADMIN));
    const { user, id, pw, submit, onSignedIn } = setup(server);
    await user.type(id, 'bride');
    await user.type(pw, 'secret-for-test');
    await user.click(submit);
    expect(onSignedIn).toHaveBeenCalledWith(ADMIN);
    expect(server.calls[0]).toMatchObject({
      method: 'POST',
      path: '/login',
      body: { loginId: 'bride', password: 'secret-for-test' },
    });
  });

  it('on a wrong login clears only the password and moves focus there', async () => {
    const server = createFakeServer();
    server.on('POST', '/login', () => fail('INVALID_LOGIN'));
    const { user, id, pw, submit } = setup(server);
    await user.type(id, 'bride');
    await user.type(pw, 'wrong-password');
    await user.click(submit);
    expect(screen.getByTestId('login-error').textContent).toContain(
      '아이디나 비밀번호가 맞지 않아요',
    );
    expect(id.value).toBe('bride');
    expect(pw.value).toBe('');
    expect(document.activeElement).toBe(pw);
  });

  it('shows the lock message', async () => {
    const server = createFakeServer();
    server.on('POST', '/login', () => fail('LOCKED', true));
    const { user, id, pw, submit } = setup(server);
    await user.type(id, 'bride');
    await user.type(pw, 'whatever-pass');
    await user.click(submit);
    expect(screen.getByTestId('login-error').textContent).toContain(
      '로그인을 잠시 막았어요. 15분 뒤에 다시 해 주세요',
    );
  });

  it('on LOGIN_BUSY says to try again shortly and keeps both fields (BR1.1)', async () => {
    const server = createFakeServer();
    server.on('POST', '/login', () => fail('LOGIN_BUSY', true));
    const { user, id, pw, submit, onSignedIn } = setup(server);
    await user.type(id, 'bride');
    await user.type(pw, 'secret-for-test');
    await user.click(submit);
    const error = await screen.findByTestId('login-error');
    expect(error.textContent).toContain('로그인 요청이 많아요. 잠시 뒤에 다시 해 주세요');
    expect(error.getAttribute('role')).toBe('alert');
    expect([id.value, pw.value]).toEqual(['bride', 'secret-for-test']);
    expect(submit.disabled).toBe(false);
    expect(onSignedIn).not.toHaveBeenCalled();
    // The error code itself is never on screen (BR5.5).
    expect(document.body.textContent).not.toContain('LOGIN_BUSY');
  });

  it('keeps the input on a network failure and blocks the button while sending', async () => {
    const server = createFakeServer();
    const pending = deferred<'network'>();
    server.on('POST', '/login', () => pending.promise);
    const { user, id, pw, submit } = setup(server);
    await user.type(id, 'bride');
    await user.type(pw, 'secret-for-test');
    await user.click(submit);
    expect(submit.disabled).toBe(true);
    await user.click(submit);
    pending.resolve('network');
    expect(await screen.findByTestId('login-error')).toHaveProperty(
      'textContent',
      expect.stringContaining('연결이 원활하지 않아요'),
    );
    expect(server.count('POST', '/login')).toBe(1);
    expect([id.value, pw.value]).toEqual(['bride', 'secret-for-test']);
  });

  it('shows the "session ended" notice and has no sign-up or reset link', () => {
    const { container } = render(
      <AdminLoginScreen
        api={createFakeServer().api}
        notice="SESSION_EXPIRED"
        onSignedIn={vi.fn()}
      />,
    );
    expect(screen.getByTestId('login-notice').textContent).toBe(
      '로그인이 끝났어요. 다시 로그인해 주세요',
    );
    expect(container.querySelector('a')).toBeNull();
    expect(container.textContent).not.toMatch(/가입|비밀번호 찾기|로그인 유지/);
    expect(container.querySelector('input[type="checkbox"]')).toBeNull();
  });
});
