// A2 messages tab (W5): newest-first list with the "숨김" chip, expand on press, the
// "숨긴 것만" filter and empty words, hide with the 5 s undo (BR4.2, BR4.3), show again,
// a failed hide keeps the row, and an ended session stops the tab (the U3 shell shows login).
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminApiClient, AdminHttpMethod } from '@contracts/admin-console-slots';
import type { Result } from '@contracts/common';
import { MessagesTab, type AdminMessage } from '../../client/admin/MessagesTab';
import { MESSAGES_TAB } from '../../client/admin/messages-tab';
import { deferred, fail, ok } from './fake-api';

afterEach(cleanup);

type Handler = (body: unknown) => Result<unknown> | Promise<Result<unknown>>;

function createFakeAdminApi() {
  const routes = new Map<string, Handler>();
  const calls: string[] = [];
  const api: AdminApiClient = {
    async request<T>(method: AdminHttpMethod, path: string, body?: unknown) {
      calls.push(`${method} ${path}`);
      const handler = routes.get(`${method} ${path}`);
      if (!handler) return fail('NOT_FOUND') as Result<T>;
      return (await handler(body)) as Result<T>;
    },
  };
  return {
    api,
    calls,
    on: (method: AdminHttpMethod, path: string, handler: Handler) =>
      routes.set(`${method} ${path}`, handler),
  };
}

const message = (id: string, overrides: Partial<AdminMessage> = {}): AdminMessage => ({
  messageId: id,
  flowerId: `flower-${id}`,
  nickname: '민지',
  text: '결혼 축하해요!',
  hidden: false,
  hiddenAt: null,
  updatedAt: '2027-01-05T03:30:00.000Z',
  ...overrides,
});

function renderTab(server: ReturnType<typeof createFakeAdminApi>, undoMs?: number) {
  return render(
    <MessagesTab
      api={server.api}
      onSessionEnded={vi.fn()}
      {...(undoMs !== undefined ? { undoMs } : {})}
    />,
  );
}

describe('MessagesTab (A2)', () => {
  it('is registered as the C5 tab "메시지" with id messages', () => {
    expect(MESSAGES_TAB).toMatchObject({ id: 'messages', label: '메시지', order: 40 });
    expect(MESSAGES_TAB.component).toBe(MessagesTab);
  });

  it('shows "불러오는 중…", then the rows in the order the server sent, with the "숨김" chip', async () => {
    const server = createFakeAdminApi();
    const pending = deferred<Result<unknown>>();
    server.on('GET', '/messages', () => pending.promise);
    renderTab(server);
    expect(screen.getByTestId('messages-loading').textContent).toBe('불러오는 중…');
    pending.resolve(
      ok({ messages: [message('m2', { nickname: '준호', hidden: true }), message('m1')] }),
    );
    const list = await screen.findByTestId('messages-list');
    const rows = within(list).getAllByRole('listitem');
    expect(rows.map((r) => r.getAttribute('data-testid'))).toEqual([
      'message-row-m2',
      'message-row-m1',
    ]);
    expect(within(rows[0] as HTMLElement).getByTestId('message-hidden-chip').textContent).toBe(
      '숨김',
    );
    expect(within(rows[0] as HTMLElement).getByTestId('message-show-m2').textContent).toBe(
      '다시 보이기',
    );
    expect(within(rows[1] as HTMLElement).queryByTestId('message-hidden-chip')).toBeNull();
    expect(within(rows[1] as HTMLElement).getByTestId('message-hide-m1').textContent).toBe(
      '숨기기',
    );
  });

  it('shows the whole message as text when a row is pressed (BR3.5)', async () => {
    const server = createFakeAdminApi();
    const text = '<img src=x onerror=alert(1)>\n둘째 줄';
    server.on('GET', '/messages', () => ok({ messages: [message('m1', { text })] }));
    renderTab(server);
    const toggle = await screen.findByTestId('message-row-toggle-m1');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const shown = within(screen.getByTestId('message-row-m1')).getByTestId('message-text');
    expect(shown.textContent).toBe(text);
    expect(shown.className).toContain('u4-admin-text--full');
    expect(document.querySelector('img')).toBeNull();
  });

  it('filters "숨긴 것만" on screen and shows the empty words for each view', async () => {
    const server = createFakeAdminApi();
    server.on('GET', '/messages', () => ok({ messages: [message('m1')] }));
    renderTab(server);
    await screen.findByTestId('messages-list');
    await userEvent.click(screen.getByTestId('messages-filter-hidden'));
    expect(screen.getByTestId('messages-empty').textContent).toBe('숨긴 메시지가 없어요');
    expect(server.calls).toEqual(['GET /messages']); // no new read
    cleanup();
    const empty = createFakeAdminApi();
    empty.on('GET', '/messages', () => ok({ messages: [] }));
    renderTab(empty);
    expect((await screen.findByTestId('messages-empty')).textContent).toBe(
      '아직 남겨진 메시지가 없어요',
    );
  });

  it('hides at once, shows "숨겼어요 [되돌리기]", and 되돌리기 shows the message again (BR4.2, BR4.3)', async () => {
    const server = createFakeAdminApi();
    server.on('GET', '/messages', () => ok({ messages: [message('m1')] }));
    server.on('POST', '/messages/m1/hide', () => ok({ messageId: 'm1', hidden: true }));
    server.on('POST', '/messages/m1/show', () => ok({ messageId: 'm1', hidden: false }));
    renderTab(server);
    await userEvent.click(await screen.findByTestId('message-hide-m1'));
    expect(screen.getByTestId('message-hidden-chip').textContent).toBe('숨김');
    expect(screen.getByTestId('messages-undo-toast').textContent).toContain('숨겼어요');
    await userEvent.click(screen.getByTestId('messages-undo-button'));
    await waitFor(() => expect(screen.queryByTestId('message-hidden-chip')).toBeNull());
    expect(screen.queryByTestId('messages-undo-toast')).toBeNull();
    expect(server.calls).toEqual([
      'GET /messages',
      'POST /messages/m1/hide',
      'POST /messages/m1/show',
    ]);
  });

  it('lets the undo notice go after 5 seconds, and "다시 보이기" still shows the message', async () => {
    const server = createFakeAdminApi();
    server.on('GET', '/messages', () => ok({ messages: [message('m1')] }));
    server.on('POST', '/messages/m1/hide', () => ok({ messageId: 'm1', hidden: true }));
    server.on('POST', '/messages/m1/show', () => ok({ messageId: 'm1', hidden: false }));
    renderTab(server);
    const hide = await screen.findByTestId('message-hide-m1');
    // Use real timers for the initial async list, then control only the undo clock.
    vi.useFakeTimers();
    try {
      await act(async () => {
        fireEvent.click(hide);
      });
      expect(screen.getByTestId('messages-undo-toast')).toBeTruthy();
      act(() => {
        vi.advanceTimersByTime(4_999);
      });
      expect(screen.getByTestId('messages-undo-toast')).toBeTruthy();
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.queryByTestId('messages-undo-toast')).toBeNull();
      expect(screen.getByTestId('message-hidden-chip')).toBeTruthy();
      expect(server.calls).toEqual(['GET /messages', 'POST /messages/m1/hide']);
      await act(async () => {
        fireEvent.click(screen.getByTestId('message-show-m1'));
      });
      expect(screen.getByTestId('message-hide-m1')).toBeTruthy();
      expect(screen.queryByTestId('message-hidden-chip')).toBeNull();
      expect(server.calls).toEqual([
        'GET /messages',
        'POST /messages/m1/hide',
        'POST /messages/m1/show',
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the row as it was and says so when hiding fails', async () => {
    const server = createFakeAdminApi();
    server.on('GET', '/messages', () => ok({ messages: [message('m1')] }));
    server.on('POST', '/messages/m1/hide', () => fail('INTERNAL', true));
    renderTab(server);
    await userEvent.click(await screen.findByTestId('message-hide-m1'));
    expect((await screen.findByTestId('messages-failure')).textContent).toBe(
      '숨기지 못했어요. 다시 시도해 주세요',
    );
    expect(screen.queryByTestId('message-hidden-chip')).toBeNull();
    expect(screen.queryByTestId('messages-undo-toast')).toBeNull();
  });

  it('stops without an error of its own when the session has ended (W5 5)', async () => {
    const server = createFakeAdminApi();
    server.on('GET', '/messages', () => ok({ messages: [message('m1')] }));
    server.on('POST', '/messages/m1/hide', () => fail('SESSION_EXPIRED'));
    renderTab(server);
    await userEvent.click(await screen.findByTestId('message-hide-m1'));
    await waitFor(() => expect(screen.queryByTestId('messages-list')).toBeNull());
    expect(screen.queryByTestId('messages-failure')).toBeNull();
    expect(screen.queryByTestId('messages-undo-toast')).toBeNull();
    cleanup();
    const ended = createFakeAdminApi();
    ended.on('GET', '/messages', () => fail('NOT_ADMIN'));
    renderTab(ended);
    await waitFor(() => expect(screen.queryByTestId('messages-loading')).toBeNull());
    expect(screen.queryByTestId('messages-error')).toBeNull();
  });

  it('shows the load error with a reload that reads again', async () => {
    const server = createFakeAdminApi();
    let calls = 0;
    server.on('GET', '/messages', () =>
      ++calls === 1 ? fail('INTERNAL', true) : ok({ messages: [message('m1')] }),
    );
    renderTab(server);
    expect((await screen.findByTestId('messages-error')).textContent).toContain(
      '메시지를 불러오지 못했어요',
    );
    await userEvent.click(screen.getByTestId('messages-reload'));
    expect(await screen.findByTestId('message-row-m1')).toBeTruthy();
  });

  it('says "지금은 메시지를 불러올 수 없어요" while the flowers are off (BR1.6), and reads again on reload', async () => {
    const server = createFakeAdminApi();
    let calls = 0;
    server.on('GET', '/messages', () =>
      ++calls === 1 ? fail('FLOWERS_UNAVAILABLE', true) : ok({ messages: [message('m1')] }),
    );
    renderTab(server);
    const notice = await screen.findByTestId('messages-unavailable');
    expect(notice.textContent).toContain('지금은 메시지를 불러올 수 없어요');
    expect(notice.textContent).not.toContain('메시지를 불러오지 못했어요');
    expect(screen.queryByTestId('messages-error')).toBeNull();
    expect(screen.queryByTestId('messages-filter-all')).toBeNull();
    await userEvent.click(screen.getByTestId('messages-reload'));
    expect(await screen.findByTestId('message-row-m1')).toBeTruthy();
    expect(server.calls.filter((c) => c === 'GET /messages')).toHaveLength(2);
  });

  it('says the flowers are off, not "숨기지 못했어요", when a hide meets FLOWERS_UNAVAILABLE', async () => {
    const server = createFakeAdminApi();
    server.on('GET', '/messages', () => ok({ messages: [message('m1')] }));
    server.on('POST', '/messages/m1/hide', () => fail('FLOWERS_UNAVAILABLE', true));
    renderTab(server);
    await userEvent.click(await screen.findByTestId('message-hide-m1'));
    expect((await screen.findByTestId('messages-failure')).textContent).toBe(
      '지금은 메시지를 불러올 수 없어요',
    );
    expect(screen.queryByTestId('message-hidden-chip')).toBeNull();
  });
});
