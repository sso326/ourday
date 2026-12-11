import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DeleteGuestDialog } from '../../client/guests/DeleteGuestDialog';
import { GuestRecordCard } from '../../client/guests/GuestRecordCard';
import { createFakeServer, deferred, fail, guestRow, ok, type FakeServer } from './fixtures';

afterEach(cleanup);

// 2027-01-12 12:00 Korea time.
const NOW = () => new Date('2027-01-12T03:00:00.000Z');

function renderDialog(server: FakeServer, requestedOn: string | null = '2027-01-10') {
  const onCancel = vi.fn();
  const onDone = vi.fn();
  render(
    <DeleteGuestDialog
      api={server.api}
      guestId="g1"
      nickname="민지"
      requestedOn={requestedOn}
      now={NOW}
      onCancel={onCancel}
      onDone={onDone}
    />,
  );
  return { onCancel, onDone, user: userEvent.setup() };
}

describe('DeleteGuestDialog', () => {
  it('asks with the nickname, focuses "취소" first, and Esc or the backdrop cancel', async () => {
    const { onCancel, user } = renderDialog(createFakeServer());
    expect(screen.getByTestId('delete-dialog').textContent).toContain('민지 님의 기록을 지울까요?');
    expect(screen.getByTestId('delete-dialog').textContent).toContain('되돌릴 수 없어요');
    expect(document.activeElement).toBe(screen.getByTestId('delete-cancel'));
    await user.keyboard('{Escape}');
    fireEvent.click(screen.getByTestId('delete-dialog-backdrop'));
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it('adds the 7-day note only after 7 days (Korea time)', () => {
    renderDialog(createFakeServer(), '2027-01-04');
    expect(screen.getByTestId('over-seven-days').textContent).toBe('요청 받은 지 7일이 지났어요');
    cleanup();
    renderDialog(createFakeServer(), '2027-01-05');
    expect(screen.queryByTestId('over-seven-days')).toBeNull();
  });

  it('blocks both buttons while deleting and never sends twice', async () => {
    const server = createFakeServer();
    const pending = deferred<ReturnType<typeof ok>>();
    server.on('POST', '/deletions', () => pending.promise);
    const { onDone, onCancel, user } = renderDialog(server);
    await user.click(screen.getByTestId('delete-confirm'));
    expect(screen.getByTestId('delete-progress').textContent).toBe('지우는 중…');
    expect((screen.getByTestId('delete-confirm') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('delete-cancel') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('delete-confirm'));
    await user.keyboard('{Escape}');
    expect(onCancel).not.toHaveBeenCalled();
    pending.resolve(ok({ deletionId: 'd1', stepsDone: [], stepsSkipped: [] }));
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledWith('deleted', []));
    expect(server.count('POST', '/deletions')).toBe(1);
  });

  it('hands up the steps the server skipped with a successful deletion (BR4.2)', async () => {
    const server = createFakeServer();
    server.on('POST', '/deletions', () =>
      ok({
        deletionId: 'd1',
        stepsDone: ['identity.revoke-access', 'identity.delete'],
        stepsSkipped: ['records.flowers-messages', 'photos.photos'],
      }),
    );
    const { onDone, user } = renderDialog(server);
    await user.click(screen.getByTestId('delete-confirm'));
    await vi.waitFor(() =>
      expect(onDone).toHaveBeenCalledWith('deleted', ['records.flowers-messages', 'photos.photos']),
    );
  });

  it('treats an answer without stepsSkipped as nothing skipped', async () => {
    const server = createFakeServer();
    server.on('POST', '/deletions', () => ok({ deletionId: 'd1', stepsDone: [] }));
    const { onDone, user } = renderDialog(server);
    await user.click(screen.getByTestId('delete-confirm'));
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledWith('deleted', []));
  });

  it('on STEP_FAILED stays open and "다시 시도" sends the same request', async () => {
    const server = createFakeServer();
    let n = 0;
    server.on('POST', '/deletions', () =>
      ++n === 1
        ? fail('STEP_FAILED', true)
        : ok({ deletionId: 'd1', stepsDone: [], stepsSkipped: [] }),
    );
    const { onDone, user } = renderDialog(server);
    await user.click(screen.getByTestId('delete-confirm'));
    expect((await screen.findByTestId('delete-step-failed')).textContent).toBe(
      '일부만 지웠어요. 다시 시도해 주세요',
    );
    expect(screen.getByTestId('delete-confirm').textContent).toBe('다시 시도');
    await user.click(screen.getByTestId('delete-confirm'));
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledWith('deleted', []));
    const bodies = server.calls.filter((c) => c.method === 'POST').map((c) => c.body);
    expect(bodies).toEqual([
      { guestId: 'g1', requestedOn: '2027-01-10' },
      { guestId: 'g1', requestedOn: '2027-01-10' },
    ]);
  });

  it.each([
    ['NOT_FOUND', 'notFound'],
    ['INVALID_INPUT', 'futureDate'],
    ['SESSION_EXPIRED', 'sessionEnded'],
    ['NOT_ADMIN', 'sessionEnded'],
  ])('reports %s as %s', async (code, outcome) => {
    const server = createFakeServer();
    server.on('POST', '/deletions', () => fail(code));
    const { onDone, user } = renderDialog(server);
    await user.click(screen.getByTestId('delete-confirm'));
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledWith(outcome, []));
  });
});

describe('GuestRecordCard date handling', () => {
  it('limits the date to today (Korea time) and, for a future date, closes the dialog and focuses the date', async () => {
    const server = createFakeServer();
    server.on('POST', '/deletions', () => fail('INVALID_INPUT'));
    const onOutcome = vi.fn();
    render(
      <GuestRecordCard
        api={server.api}
        guest={guestRow('g1', '민지')}
        columns={[]}
        now={NOW}
        onClose={vi.fn()}
        onOutcome={onOutcome}
      />,
    );
    const date = screen.getByTestId('requested-on-input') as HTMLInputElement;
    expect(date.max).toBe('2027-01-12');
    fireEvent.change(date, { target: { value: '2027-01-13' } });
    const user = userEvent.setup();
    await user.click(screen.getByTestId('delete-guest-button'));
    await user.click(screen.getByTestId('delete-confirm'));
    expect((await screen.findByTestId('requested-on-error')).textContent).toContain(
      '오늘보다 뒤의 날짜는 넣을 수 없어요',
    );
    expect(screen.queryByTestId('delete-dialog')).toBeNull();
    await vi.waitFor(() => expect(document.activeElement).toBe(date));
    expect(onOutcome).not.toHaveBeenCalled();
  });
});
