// The mode tab (BR4.1 to BR4.8; AC6.1.1, AC7.1.1, AC7.1.3): hold 2 s, 5 s to cancel, one
// request, the readiness block, ending without readiness, undo by the server's clock, the
// error lines, and the 10-second re-read.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createModeTab } from '../../../client/admin/ModeTab';
import type { FestivalStatus, ModeSummary } from '../../../client/admin/festival-admin-api';
import { fail, FakeTimers, ok, settle } from '../fake-api';
import { createFakeAdminApi, serve, status, summary } from '../fake-admin';

afterEach(cleanup);

function renderTab(state: { summary: ModeSummary; status: FestivalStatus }) {
  const admin = createFakeAdminApi();
  serve(admin, state);
  const timers = new FakeTimers();
  const ModeTab = createModeTab({ timers });
  const view = render(<ModeTab api={admin.api} onSessionEnded={vi.fn()} />);
  return { admin, timers, state, view };
}

const hold = (testId: string) => fireEvent.pointerDown(screen.getByTestId(testId));
const letGo = (testId: string) => fireEvent.pointerUp(screen.getByTestId(testId));

describe('ModeTab', () => {
  it('shows the mode, the guests, the venue link, what the Festival changes and "큰 화면 열기"', async () => {
    renderTab({ summary: summary(), status: status() });
    await act(settle);
    expect(screen.getByTestId('mode-chip').textContent).toBe('(o) 평소 정원');
    expect(screen.getByTestId('guests-present').textContent).toBe('지금 정원에 하객 12명');
    expect(screen.getByTestId('venue-link').textContent).toBe('큰 화면 연결됨');
    expect(screen.getByText('Festival을 켜면 바뀌는 것')).toBeTruthy();
    const link = screen.getByRole('link', { name: '큰 화면 열기' });
    expect(link.getAttribute('href')).toBe('/admin/venue');
    expect(link.getAttribute('target')).toBe('_blank');
  });

  it('letting go before 2 s starts nothing and asks to hold for 2 s (3 s)', async () => {
    const { admin, timers } = renderTab({ summary: summary(), status: status() });
    await act(settle);
    hold('hold-start');
    act(() => timers.advance(1_500));
    letGo('hold-start');
    expect(screen.getByTestId('mode-notice').textContent).toBe('2초 동안 누르고 있어 주세요');
    act(() => timers.advance(10_000));
    await act(settle);
    expect(admin.count('POST /festival/start')).toBe(0);
    expect(screen.queryByTestId('mode-notice')).toBeNull();
  });

  it('cancel in the 5 s sends nothing; leaving the tab cancels too', async () => {
    const { admin, timers, view } = renderTab({ summary: summary(), status: status() });
    await act(settle);
    hold('hold-start');
    act(() => timers.advance(2_000));
    expect(screen.getByTestId('countdown').textContent).toContain('5초 뒤에 시작해요');
    act(() => timers.advance(2_000));
    expect(screen.getByTestId('countdown').textContent).toContain('3초 뒤에 시작해요');
    fireEvent.click(screen.getByTestId('cancel-countdown'));
    act(() => timers.advance(10_000));
    await act(settle);
    expect(admin.count('POST /festival/start')).toBe(0);

    hold('hold-start');
    act(() => timers.advance(3_000));
    view.unmount();
    act(() => timers.advance(10_000));
    await act(settle);
    expect(admin.count('POST /festival/start')).toBe(0);
  });

  it('hiding the page during the countdown cancels it', async () => {
    const { admin, timers } = renderTab({ summary: summary(), status: status() });
    await act(settle);
    hold('hold-start');
    act(() => timers.advance(2_500));
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    visibility.mockRestore();
    act(() => timers.advance(10_000));
    await act(settle);
    expect(admin.count('POST /festival/start')).toBe(0);
    expect(screen.queryByTestId('countdown')).toBeNull();
  });

  it('after 2 s and 5 s the start API is called once, then the state is read again', async () => {
    const t = renderTab({ summary: summary(), status: status() });
    t.admin.on('POST', '/festival/start', () => {
      t.state.summary = summary({
        mode: 'festival',
        modeChangedAt: '2027-02-27T03:00:00.000Z',
        undoableUntil: '2027-02-27T03:01:00.000Z',
      });
      // The status read after the start says the server time is the start time.
      return ok({ mode: 'festival' });
    });
    await act(settle);
    hold('hold-start');
    act(() => t.timers.advance(7_000));
    await act(settle);
    expect(t.admin.count('POST /festival/start')).toBe(1);
    expect(t.admin.count('GET /summary')).toBe(2);
    expect(screen.getByTestId('mode-chip').textContent).toBe('(*) Festival 진행 중');
    expect(screen.getByTestId('undo').textContent).toBe('되돌리기 1:00');
    expect(screen.getByTestId('hold-end')).toBeTruthy();
  });

  it('production not ready: the start is blocked and names the missing pictures', async () => {
    renderTab({
      summary: summary(),
      status: status({
        readiness: {
          environment: 'production',
          requiredAssets: ['FES-001', 'FES-002', 'FES-003'],
          missingAssets: ['FES-001', 'FES-003'],
          startAllowed: false,
          catalogReadFailed: false,
        },
      }),
    });
    await act(settle);
    expect((screen.getByTestId('hold-start') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('not-ready').textContent).toBe(
      'Festival 그림(FES-001, FES-003)이 승인되기 전이라 운영에서는 시작할 수 없어요',
    );
  });

  it('ending works whatever the readiness (BR4.8) and sends to normal', async () => {
    const t = renderTab({
      summary: summary({ mode: 'festival', modeChangedAt: '2027-02-27T02:00:00.000Z' }),
      status: status({
        readiness: {
          environment: 'production',
          requiredAssets: ['FES-001', 'FES-002', 'FES-003'],
          missingAssets: ['FES-002'],
          startAllowed: false,
          catalogReadFailed: true,
        },
      }),
    });
    t.admin.on('POST', '/garden/mode', () => ok({ mode: 'normal' }));
    await act(settle);
    expect(screen.queryByTestId('undo')).toBeNull();
    hold('hold-end');
    act(() => t.timers.advance(2_000));
    expect(screen.getByTestId('countdown').textContent).toContain('5초 뒤에 끝내요');
    act(() => t.timers.advance(5_000));
    await act(settle);
    expect(t.admin.calls.filter((c) => c.route === 'POST /garden/mode')).toEqual([
      { route: 'POST /garden/mode', body: { to: 'normal' } },
    ]);
  });

  it('undo counts down by the server clock and says when the minute is over', async () => {
    const t = renderTab({
      summary: summary({
        mode: 'festival',
        modeChangedAt: '2027-02-27T02:59:12.000Z',
        undoableUntil: '2027-02-27T03:00:12.000Z',
      }),
      // This device runs 0 s behind; the server says 03:00:00, so 12 s are left.
      status: status({ serverTime: '2027-02-27T02:59:24.000Z' }),
    });
    t.admin.on('POST', '/garden/mode/undo', () => fail('UNDO_WINDOW_CLOSED'));
    await act(settle);
    expect(screen.getByTestId('undo').textContent).toBe('되돌리기 0:48');
    act(() => t.timers.advance(1_000));
    expect(screen.getByTestId('undo').textContent).toBe('되돌리기 0:47');
    fireEvent.click(screen.getByTestId('undo'));
    await act(settle);
    expect(screen.getByTestId('undo-notice').textContent).toBe('되돌릴 수 있는 1분이 지났어요');
  });

  it('shows one line per error and reads the state again', async () => {
    const cases: Array<[string, string]> = [
      ['MODE_TRANSITION_NOT_ALLOWED', '다른 관리자가 먼저 바꿨거나 지금은 바꿀 수 없어요'],
      ['FESTIVAL_NOT_READY', 'Festival 그림이 승인되기 전이라 운영에서는 시작할 수 없어요'],
      ['NETWORK', '연결이 불안정해요. 다시 눌러 주세요'],
      ['INTERNAL', '연결이 불안정해요. 다시 눌러 주세요'],
    ];
    for (const [code, line] of cases) {
      const t = renderTab({ summary: summary(), status: status() });
      t.admin.on('POST', '/festival/start', () => fail(code, code === 'NETWORK'));
      await act(settle);
      hold('hold-start');
      act(() => t.timers.advance(7_000));
      await act(settle);
      expect(screen.getByTestId('mode-notice').textContent).toBe(line);
      expect(t.admin.count('GET /summary')).toBe(2);
      expect(screen.getByTestId('mode-chip').textContent).toBe('(o) 평소 정원');
      cleanup();
    }
  });

  it('a refused Memory change says "지금은 바꿀 수 없어요"', async () => {
    const t = renderTab({
      summary: summary(),
      status: status({ festivalEndedAt: '2027-02-27T05:00:00.000Z' }),
    });
    t.admin.on('POST', '/garden/mode', () => fail('MODE_TRANSITION_NOT_ALLOWED'));
    await act(settle);
    expect(screen.getByTestId('mode-chip').textContent).toBe('(o) 평소 정원 · Festival 끝남');
    hold('hold-memory');
    act(() => t.timers.advance(7_000));
    await act(settle);
    expect(screen.getByTestId('mode-notice').textContent).toBe('지금은 바꿀 수 없어요');
  });

  it('Memory Garden shows the note and no buttons; the venue link says when it dropped', async () => {
    renderTab({
      summary: summary({ mode: 'memory' }),
      status: status({ venue: { connected: false, lastSeenAt: '2027-02-27T02:57:00.000Z' } }),
    });
    await act(settle);
    expect(screen.getByTestId('memory-note').textContent).toBe(
      '결혼식 날의 정원을 보기만 할 수 있어요',
    );
    expect(screen.queryByRole('button', { name: /길게 눌러/ })).toBeNull();
    expect(screen.getByTestId('venue-link').textContent).toBe('(!) 큰 화면 끊김 · 3분 전');
  });

  it('reads the state again every 10 s while visible; a failed first read offers a retry', async () => {
    const t = renderTab({
      summary: summary(),
      status: status({ venue: { connected: false, lastSeenAt: null } }),
    });
    await act(settle);
    expect(screen.getByTestId('venue-link').textContent).toBe('큰 화면 안 열림');
    act(() => t.timers.advance(10_000));
    await act(settle);
    expect(t.admin.count('GET /festival/status')).toBe(2);
    cleanup();

    const admin = createFakeAdminApi();
    admin.on('GET', '/summary', () => fail('NETWORK', true));
    admin.on('GET', '/festival/status', () => ok(status()));
    const ModeTab = createModeTab({ timers: new FakeTimers() });
    render(<ModeTab api={admin.api} onSessionEnded={vi.fn()} />);
    await act(settle);
    expect(screen.getByRole('alert').textContent).toBe('연결이 불안정해요. 다시 눌러 주세요');
    admin.on('GET', '/summary', () => ok(summary()));
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    await act(settle);
    expect(screen.getByTestId('mode-chip')).toBeTruthy();
  });

  it('works with the keyboard: Space held for 2 s starts the countdown', async () => {
    const { timers } = renderTab({ summary: summary(), status: status() });
    await act(settle);
    const button = screen.getByTestId('hold-start');
    fireEvent.keyDown(button, { key: ' ' });
    act(() => timers.advance(2_000));
    expect(screen.getByTestId('countdown')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByTestId('cancel-countdown'));
  });
});
