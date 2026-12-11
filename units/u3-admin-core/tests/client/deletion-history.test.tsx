import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeletionRecordView } from '../../client/admin-api';
import { DeletionHistory } from '../../client/guests/DeletionHistory';
import { createFakeServer, fail, ok } from './fixtures';

afterEach(cleanup);

const record = (over: Partial<DeletionRecordView>): DeletionRecordView => ({
  deletionId: 'd1',
  scope: 'one',
  subjectGuestId: 'g1',
  requestedOn: '2027-01-10',
  startedAt: '2027-01-12T03:00:00.000Z',
  completedAt: '2027-01-12T03:00:00.000Z',
  stepsDone: ['identity.revoke-access', 'identity.delete'],
  stepsSkipped: [],
  failedStep: null,
  overSevenDays: false,
  ...over,
});

describe('DeletionHistory', () => {
  it('shows the empty message', async () => {
    const server = createFakeServer();
    server.on('GET', '/deletions', () => ok({ records: [] }));
    render(<DeletionHistory api={server.api} reloadKey={0} onChanged={vi.fn()} />);
    expect((await screen.findByTestId('history-empty')).textContent).toBe(
      '아직 지운 기록이 없어요',
    );
  });

  it('shows "—" for an empty request date, the Korea-time deletion date and the 7-day chip', async () => {
    const server = createFakeServer();
    server.on('GET', '/deletions', () =>
      ok({
        records: [
          record({ deletionId: 'd1', requestedOn: null, completedAt: '2027-01-12T15:30:00.000Z' }),
          record({ deletionId: 'd2', requestedOn: '2027-01-04', overSevenDays: true }),
        ],
      }),
    );
    render(<DeletionHistory api={server.api} reloadKey={0} onChanged={vi.fn()} />);
    const requested = await screen.findAllByTestId('history-requested-on');
    expect(requested.map((r) => r.textContent)).toEqual(['—', '2027-01-04']);
    expect(screen.getAllByTestId('history-completed-on')[0]?.textContent).toBe('2027-01-13');
    expect(screen.getAllByTestId('history-late')).toHaveLength(1);
    expect(screen.getByTestId('history-late').textContent).toBe('7일 넘김');
    expect(screen.queryByTestId('history-retry')).toBeNull();
  });

  it('shows "건너뛴 단계 있음" only on rows with skipped steps (BR4.2)', async () => {
    const server = createFakeServer();
    server.on('GET', '/deletions', () =>
      ok({
        records: [
          record({ deletionId: 'd1', stepsSkipped: ['records.flowers-messages', 'photos.photos'] }),
          record({ deletionId: 'd2', stepsSkipped: [] }),
          record({ deletionId: 'd3', stepsSkipped: ['photos.photos'], overSevenDays: true }),
        ],
      }),
    );
    render(<DeletionHistory api={server.api} reloadKey={0} onChanged={vi.fn()} />);
    const rows = await screen.findAllByTestId('history-row');
    const chips = rows.map((row) => within(row).queryByTestId('history-skipped')?.textContent);
    expect(chips).toEqual(['건너뛴 단계 있음', undefined, '건너뛴 단계 있음']);
    // Both chips can show on one row, and step ids are never shown.
    expect(within(rows[2] as HTMLElement).getByTestId('history-late').textContent).toBe('7일 넘김');
    expect(rows.map((r) => r.textContent).join(' ')).not.toMatch(/photos|flowers/);
  });

  it('offers "다시 시도" for an unfinished record and resends it', async () => {
    const server = createFakeServer();
    let finished = false;
    server.on('GET', '/deletions', () =>
      ok({
        records: [
          record({
            completedAt: finished ? '2027-01-12T03:00:00.000Z' : null,
            failedStep: finished ? null : 'photos.photos',
          }),
        ],
      }),
    );
    server.on('POST', '/deletions', () => {
      finished = true;
      return ok({ deletionId: 'd1', stepsDone: [] });
    });
    const onChanged = vi.fn();
    render(<DeletionHistory api={server.api} reloadKey={0} onChanged={onChanged} />);
    expect((await screen.findByTestId('history-completed-on')).textContent).toBe('끝나지 않음');
    await userEvent.click(screen.getByTestId('history-retry'));
    await vi.waitFor(() => expect(screen.queryByTestId('history-retry')).toBeNull());
    expect(server.calls.find((c) => c.method === 'POST')?.body).toEqual({
      guestId: 'g1',
      requestedOn: '2027-01-10',
    });
    expect(onChanged).toHaveBeenCalled();
  });

  it('never shows a nickname, and shows an error with reload', async () => {
    const server = createFakeServer();
    let n = 0;
    server.on('GET', '/deletions', () =>
      ++n === 1 ? fail('INTERNAL', true) : ok({ records: [record({})] }),
    );
    const { container } = render(
      <DeletionHistory api={server.api} reloadKey={0} onChanged={vi.fn()} />,
    );
    expect((await screen.findByTestId('history-error')).textContent).toContain(
      '지운 기록을 불러오지 못했어요',
    );
    await userEvent.click(screen.getByTestId('history-reload'));
    expect(await screen.findByTestId('history-row')).toBeTruthy();
    expect(Object.keys(record({}))).not.toContain('nickname');
    expect(container.textContent).not.toContain('g1');
  });
});
