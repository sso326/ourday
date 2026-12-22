// rules.md BR4.2 to BR4.5; frontend-components RetentionTab and DeleteAllConfirm.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RETENTION_TAB } from '../../../client/admin/retention-tab';
import { RetentionTab } from '../../../client/admin/RetentionTab';
import type { BulkDeletionStatus } from '../../../client/admin/retention-admin-api';
import {
  createFakeAdminApi,
  createFakeTimers,
  failOf,
  okOf,
  settle,
  statusOf,
  type FakeAdminApi,
  type FakeTimers,
} from './fake-admin';

afterEach(cleanup);

async function mount(
  answer: () => ReturnType<typeof okOf<BulkDeletionStatus>> | ReturnType<typeof failOf>,
) {
  const admin: FakeAdminApi = createFakeAdminApi();
  const timers: FakeTimers = createFakeTimers();
  const ended: string[] = [];
  admin.on('GET', '/retention', answer);
  const view = render(
    <RetentionTab api={admin.api} onSessionEnded={(r) => ended.push(r)} timers={timers} />,
  );
  await act(settle);
  return { admin, timers, view, ended };
}

const phaseText = () => screen.getByTestId('retention-phase').textContent;
const startButton = () => screen.getByTestId('retention-start') as HTMLButtonElement;

describe('기록 보관 tab registration', () => {
  it('is the C5 tab retention, order 70, "기록 보관"', () => {
    expect(RETENTION_TAB).toMatchObject({ id: 'retention', order: 70, label: '기록 보관' });
  });
});

describe('기록 보관 tab by phase', () => {
  it('before: the day it opens and a blocked button', async () => {
    await mount(() => okOf(statusOf({ phase: 'before', today: '2027-03-01' })));
    expect(phaseText()).toBe('2028-02-28부터 지울 수 있어요');
    expect(startButton().disabled).toBe(true);
  });

  it('open: the due day and the days left', async () => {
    await mount(() => okOf(statusOf({ daysLeft: 5 })));
    expect(phaseText()).toBe('2028-03-06까지 지워야 해요 (5일 남음)');
    expect(startButton().disabled).toBe(false);
    expect(startButton().textContent).toBe('모두 지우기');
    expect(screen.queryByTestId('retention-overdue')).toBeNull();
  });

  it('overdue: a mark and words, not colour alone', async () => {
    await mount(() => okOf(statusOf({ overdue: true, daysLeft: -1 })));
    const warning = screen.getByTestId('retention-overdue');
    expect(warning.textContent).toContain('기한이 지났어요');
    expect(warning.querySelector('.u7-mark')?.textContent).toBe('!');
    expect(warning.getAttribute('role')).toBe('alert');
  });

  it('running: says it is deleting and reads again every 3 s until it is done', async () => {
    let phase: BulkDeletionStatus['phase'] = 'running';
    const { admin, timers } = await mount(() =>
      okOf(statusOf({ phase, completedAt: phase === 'done' ? '2028-02-28T01:00:05.000Z' : null })),
    );
    expect(phaseText()).toContain('지우는 중이에요');
    expect(screen.queryByTestId('retention-start')).toBeNull();
    expect(timers.pending()).toEqual([{ ms: 3000 }]);
    await act(async () => {
      timers.run(3000);
      await settle();
    });
    expect(admin.count('GET /retention')).toBe(2);
    phase = 'done';
    await act(async () => {
      timers.run(3000);
      await settle();
    });
    expect(phaseText()).toBe('2028년 2월 28일에 모두 지웠어요');
    expect(timers.pending()).toEqual([]);
  });

  it('failed: the step it stopped at and 다시 실행; with no step it says it stopped', async () => {
    await mount(() =>
      okOf(statusOf({ phase: 'failed', failedStep: 'photos.photos', deletionId: 'd' })),
    );
    expect(phaseText()).toBe('사진 단계에서 멈췄어요');
    expect(startButton().textContent).toBe('다시 실행');
    cleanup();
    await mount(() => okOf(statusOf({ phase: 'failed', failedStep: null, deletionId: 'd' })));
    expect(phaseText()).toBe('지우다가 멈췄어요');
  });

  it('done: the day, and a warning naming skipped steps', async () => {
    await mount(() =>
      okOf(
        statusOf({
          phase: 'done',
          completedAt: '2028-03-01T16:00:00.000Z',
          warning: true,
          stepsSkipped: ['photos.photos'],
        }),
      ),
    );
    expect(phaseText()).toBe('2028년 3월 2일에 모두 지웠어요');
    expect(screen.getByTestId('retention-skipped').textContent).toContain(
      '지우지 못한 기록이 있어요: 사진',
    );
    expect(screen.queryByTestId('retention-start')).toBeNull();
  });

  it('a read error says so and offers 다시 시도', async () => {
    let fail = true;
    await mount(() => (fail ? failOf('INTERNAL', true) : okOf(statusOf())));
    expect(screen.getByTestId('retention-read-error').textContent).toContain(
      '상태를 읽지 못했어요',
    );
    fail = false;
    await act(async () => {
      fireEvent.click(screen.getByText('다시 시도'));
      await settle();
    });
    expect(phaseText()).toContain('2028-03-06까지');
  });
});

describe('delete-all confirm', () => {
  async function openConfirm(
    counts: BulkDeletionStatus['counts'] = { guests: 12, flowers: 9, photos: 30 },
  ) {
    const mounted = await mount(() => okOf(statusOf({ counts })));
    mounted.admin.on('POST', '/retention/delete-all', () => okOf(statusOf({ phase: 'running' })));
    fireEvent.click(startButton());
    return mounted;
  }

  it('shows the counts and runs only after a 2 s hold', async () => {
    const { admin, timers } = await openConfirm();
    expect(screen.getByTestId('confirm-text').textContent).toBe(
      '하객 12명, 꽃 9송이, 사진 30장을 모두 지워요. 되돌릴 수 없어요',
    );
    const hold = screen.getByTestId('hold-delete-all');
    fireEvent.pointerDown(hold);
    expect(hold.getAttribute('data-holding')).toBe('true');
    expect(timers.pending()).toEqual([{ ms: 2000 }]);
    expect(admin.count('POST /retention/delete-all')).toBe(0);
    await act(async () => {
      timers.run(2000);
      await settle();
    });
    expect(admin.count('POST /retention/delete-all')).toBe(1);
    expect(phaseText()).toContain('지우는 중이에요');
    expect(timers.pending()).toEqual([{ ms: 3000 }]);
  });

  it('letting go early cancels and says to hold longer', async () => {
    const { admin, timers } = await openConfirm();
    const hold = screen.getByTestId('hold-delete-all');
    fireEvent.pointerDown(hold);
    fireEvent.pointerUp(hold);
    expect(screen.getByTestId('hold-longer').textContent).toBe('2초 동안 누르고 있어 주세요');
    timers.run(2000);
    await act(settle);
    expect(admin.count('POST /retention/delete-all')).toBe(0);
  });

  it('works with a held key too', async () => {
    const { admin, timers } = await openConfirm();
    const hold = screen.getByTestId('hold-delete-all');
    fireEvent.keyDown(hold, { key: 'Enter' });
    await act(async () => {
      timers.run(2000);
      await settle();
    });
    expect(admin.count('POST /retention/delete-all')).toBe(1);
  });

  it('without counts says it could not check them, and can still run', async () => {
    const { admin, timers } = await openConfirm(null);
    expect(screen.getByTestId('confirm-text').textContent).toContain('수를 확인하지 못했어요');
    fireEvent.pointerDown(screen.getByTestId('hold-delete-all'));
    await act(async () => {
      timers.run(2000);
      await settle();
    });
    expect(admin.count('POST /retention/delete-all')).toBe(1);
  });

  it('취소 closes the confirm without a request', async () => {
    const { admin } = await openConfirm();
    fireEvent.click(screen.getByTestId('confirm-cancel'));
    expect(screen.queryByTestId('hold-delete-all')).toBeNull();
    expect(admin.count('POST /retention/delete-all')).toBe(0);
  });

  it('a refused start (not reached) shows a notice', async () => {
    const mounted = await mount(() => okOf(statusOf()));
    mounted.admin.on('POST', '/retention/delete-all', () => failOf('RETENTION_NOT_REACHED'));
    fireEvent.click(startButton());
    fireEvent.pointerDown(screen.getByTestId('hold-delete-all'));
    await act(async () => {
      mounted.timers.run(2000);
      await settle();
    });
    expect(screen.getByTestId('retention-notice').textContent).toBe(
      '아직 지울 수 있는 날이 아니에요.',
    );
  });
});

describe('stopping the reads', () => {
  it('stops reading again when the session ended', async () => {
    let calls = 0;
    const { admin, timers } = await mount(() => {
      calls += 1;
      return calls === 1 ? okOf(statusOf({ phase: 'running' })) : failOf('SESSION_EXPIRED');
    });
    await act(async () => {
      timers.run(3000);
      await settle();
    });
    expect(admin.count('GET /retention')).toBe(2);
    expect(timers.pending()).toEqual([]);
  });

  it('stops when the tab goes away', async () => {
    const { timers, view } = await mount(() => okOf(statusOf({ phase: 'running' })));
    expect(timers.pending()).toHaveLength(1);
    view.unmount();
    expect(timers.pending()).toEqual([]);
  });
});
