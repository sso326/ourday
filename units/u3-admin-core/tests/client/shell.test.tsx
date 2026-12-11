import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import type { AdminTabProps, AdminTabRegistration } from '@contracts/admin-console-slots';
import { AdminApp } from '../../client/AdminApp';
import { createAdminTabRegistry } from '../../client/tab-registry';
import { ADMIN, createFakeServer, fail, ok, SUMMARY, type FakeServer } from './fixtures';

afterEach(cleanup);

function ProbeTab({ api }: AdminTabProps) {
  return (
    <button
      type="button"
      data-testid="probe-call"
      onClick={() => void api.request('GET', '/probe')}
    >
      probe
    </button>
  );
}
const OtherTab = () => <p data-testid="other-tab">다른 탭</p>;
const TABS: AdminTabRegistration[] = createAdminTabRegistry([
  { id: 'probe', order: 30, label: '하객', component: ProbeTab },
  { id: 'other', order: 40, label: '사진', component: OtherTab },
]).tabs();

function signedInServer(): FakeServer {
  const server = createFakeServer();
  server.on('GET', '/me', () => ok(ADMIN));
  server.on('GET', '/summary', () => ok(SUMMARY));
  server.on('POST', '/logout', () => ok(null));
  return server;
}

describe('AdminApp and AdminShell (A2 frame)', () => {
  it('shows the loading card, then the console with name, mode chip and guests present', async () => {
    const server = signedInServer();
    render(<AdminApp api={server.api} tabs={TABS} />);
    expect(screen.getByTestId('admin-checking').textContent).toContain('불러오는 중…');
    expect((await screen.findByTestId('display-name')).textContent).toBe('신부');
    expect((await screen.findByTestId('mode-chip')).textContent).toBe('평소 정원');
    expect(screen.getByTestId('guests-present').textContent).toBe('지금 정원에 3명');
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(
      expect.arrayContaining(['하객', '사진', '로그아웃']),
    );
  });

  it.each([
    ['festival', 'Festival 진행 중'],
    ['memory', 'Memory Garden'],
  ] as const)('labels the %s mode', async (mode, label) => {
    const server = signedInServer();
    server.on('GET', '/summary', () => ok({ ...SUMMARY, mode }));
    render(<AdminApp api={server.api} tabs={TABS} />);
    expect((await screen.findByTestId('mode-chip')).textContent).toBe(label);
  });

  it('keeps the tabs usable when the summary fails, and reads it again on tab change', async () => {
    const server = signedInServer();
    server.on('GET', '/summary', () => fail('INTERNAL', true));
    render(<AdminApp api={server.api} tabs={TABS} />);
    expect((await screen.findByTestId('summary-failed')).textContent).toBe(
      '상태를 불러오지 못했어요',
    );
    await userEvent.click(screen.getByTestId('admin-tab-other'));
    expect(await screen.findByTestId('other-tab')).toBeTruthy();
    await waitFor(() => expect(server.count('GET', '/summary')).toBe(2));
  });

  it('shows login without a session, and the expiry notice for an expired one', async () => {
    const server = createFakeServer();
    server.on('GET', '/me', () => fail('NOT_ADMIN'));
    render(<AdminApp api={server.api} tabs={TABS} />);
    expect(await screen.findByTestId('admin-login')).toBeTruthy();
    expect(screen.queryByTestId('login-notice')).toBeNull();
    cleanup();
    const expired = createFakeServer();
    expired.on('GET', '/me', () => fail('SESSION_EXPIRED'));
    render(<AdminApp api={expired.api} tabs={TABS} />);
    expect((await screen.findByTestId('login-notice')).textContent).toContain('로그인이 끝났어요');
  });

  it('goes to login when a tab call answers SESSION_EXPIRED, and back to the same tab after login', async () => {
    const server = signedInServer();
    server.on('GET', '/probe', () => fail('SESSION_EXPIRED'));
    server.on('POST', '/login', () => ok(ADMIN));
    const user = userEvent.setup();
    const ordered = createAdminTabRegistry([
      { id: 'other', order: 10, label: '사진', component: OtherTab },
      { id: 'probe', order: 30, label: '하객', component: ProbeTab },
    ]).tabs();
    render(<AdminApp api={server.api} tabs={ordered} />);
    await user.click(await screen.findByTestId('admin-tab-probe'));
    await user.click(await screen.findByTestId('probe-call'));
    expect((await screen.findByTestId('login-notice')).textContent).toContain('로그인이 끝났어요');
    await user.type(screen.getByTestId('login-id-input'), 'bride');
    await user.type(screen.getByTestId('password-input'), 'secret-for-test');
    await user.click(screen.getByTestId('login-submit'));
    expect(await screen.findByTestId('probe-call')).toBeTruthy();
    expect(screen.getByTestId('admin-tab-probe').getAttribute('aria-current')).toBe('page');
  });

  it('logs out and shows the login screen', async () => {
    const server = signedInServer();
    render(<AdminApp api={server.api} tabs={TABS} />);
    await userEvent.click(await screen.findByTestId('logout-button'));
    expect(await screen.findByTestId('admin-login')).toBeTruthy();
    expect(server.count('POST', '/logout')).toBe(1);
  });
});
