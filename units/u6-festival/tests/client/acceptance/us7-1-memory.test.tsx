// US7.1 Memory Garden으로 바꾸기, screen side of the Given/When/Then (stories.md AC7.1.1,
// AC7.1.3): the button opens only when U3 would accept it, warns first, and goes through
// the two-second hold and the five-second countdown.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createModeTab } from '../../../client/admin/ModeTab';
import { FakeTimers, ok, settle } from '../fake-api';
import { createFakeAdminApi, serve, status, summary } from '../fake-admin';

afterEach(cleanup);

function renderTab(state: Parameters<typeof serve>[1]) {
  const admin = createFakeAdminApi();
  serve(admin, state);
  const timers = new FakeTimers();
  const ModeTab = createModeTab({ timers });
  render(<ModeTab api={admin.api} onSessionEnded={vi.fn()} />);
  return { admin, timers };
}

describe('US7.1 Memory Garden으로 바꾸기 (screen)', () => {
  it('AC7.1.1 Given the Festival ended, When the admin holds the Memory button and waits, Then U3 is asked to change to memory', async () => {
    const { admin, timers } = renderTab({
      summary: summary({ mode: 'normal', modeChangedAt: '2027-02-27T05:00:00.000Z' }),
      status: status({ festivalEndedAt: '2027-02-27T05:00:00.000Z' }),
    });
    admin.on('POST', '/garden/mode', () => ok({ mode: 'memory' }));
    await act(settle);
    expect(screen.getByTestId('memory-warning').textContent).toContain(
      '바꾸면 하객이 꽃을 심거나 메시지를 쓸 수 없어요. 되돌릴 수 없어요',
    );
    const button = screen.getByTestId('hold-memory');
    expect((button as HTMLButtonElement).disabled).toBe(false);
    fireEvent.pointerDown(button);
    act(() => timers.advance(2_000));
    expect(screen.getByTestId('countdown').textContent).toContain('5초 뒤에 바꿔요');
    act(() => timers.advance(5_000));
    await act(settle);
    expect(admin.calls.filter((c) => c.route === 'POST /garden/mode')).toEqual([
      { route: 'POST /garden/mode', body: { to: 'memory' } },
    ]);
  });

  it('AC7.1.3 Given the Festival has not ended and the wedding day is not over, When the tab shows, Then the Memory button is blocked with the reason', async () => {
    renderTab({ summary: summary(), status: status() });
    await act(settle);
    const button = screen.getByTestId('hold-memory') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.getByTestId('memory-blocked').textContent).toContain(
      'Festival을 끝낸 뒤에 바꿀 수 있어요',
    );
  });

  it('AC7.1.1 Given the day after the wedding (KST), When the tab shows, Then the Memory button opens even without a Festival', async () => {
    renderTab({
      summary: summary(),
      status: status({ serverTime: '2027-02-27T15:00:00.000Z' }),
    });
    await act(settle);
    expect((screen.getByTestId('hold-memory') as HTMLButtonElement).disabled).toBe(false);
  });
});
