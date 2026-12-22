// entities.md BulkDeletionStatus; rules.md BR4.2 to BR4.5, BR4.7: five phases and overdue.
import { describe, expect, it } from 'vitest';
import type { GuestDeletionRunView } from '@contracts/guest-deletion';
import { bulkDeletionStatus } from '../../domain/bulk-deletion-status';
import { retentionWindow } from '../../domain/retention-window';

const window = (() => {
  const result = retentionWindow('2028-02-27');
  if (!result.ok) throw new Error('bad window');
  return result.value;
})();

const BEFORE = new Date('2028-02-27T14:59:59.999Z');
const OPEN = new Date('2028-02-28T01:00:00.000Z');
const AFTER_DUE = new Date('2028-03-07T01:00:00.000Z');

const run = (over: Partial<GuestDeletionRunView> = {}): GuestDeletionRunView => ({
  deletionId: 'del-1',
  startedAt: '2028-02-28T01:00:00.000Z',
  completedAt: '2028-02-28T01:00:05.000Z',
  stepsDone: [
    'identity.revoke-access',
    'records.flowers-messages',
    'photos.photos',
    'identity.delete',
  ],
  stepsSkipped: [],
  failedStep: null,
  overSevenDays: false,
  ...over,
});

const counts = { guests: 3, flowers: 2, photos: 4 };

describe('bulkDeletionStatus', () => {
  it('before: before closesAt, whatever the run and the job say', () => {
    const status = bulkDeletionStatus({ window, now: BEFORE, running: true, run: run(), counts });
    expect(status.phase).toBe('before');
    expect(status.deletionId).toBeNull();
    expect(status.overdue).toBe(false);
    expect(status.counts).toEqual(counts);
  });

  it('open: no run yet; dates and days left come along', () => {
    const status = bulkDeletionStatus({ window, now: OPEN, running: false, run: null, counts });
    expect(status).toMatchObject({
      phase: 'open',
      overdue: false,
      warning: false,
      closesAt: '2028-02-27T15:00:00.000Z',
      requestedOn: '2028-02-28',
      dueOn: '2028-03-06',
      today: '2028-02-28',
      daysLeft: 7,
      serverTime: OPEN.toISOString(),
      stepsDone: [],
    });
  });

  it('open turns overdue after dueOn', () => {
    expect(
      bulkDeletionStatus({ window, now: AFTER_DUE, running: false, run: null, counts }).overdue,
    ).toBe(true);
  });

  it('running: the in-server job is working, even with an unfinished record', () => {
    const status = bulkDeletionStatus({
      window,
      now: AFTER_DUE,
      running: true,
      run: run({ completedAt: null, stepsDone: ['identity.revoke-access'] }),
      counts: null,
    });
    expect(status.phase).toBe('running');
    expect(status.overdue).toBe(false);
    expect(status.stepsDone).toEqual(['identity.revoke-access']);
  });

  it('failed: an unfinished record and no job; failedStep names the step', () => {
    const status = bulkDeletionStatus({
      window,
      now: OPEN,
      running: false,
      run: run({
        completedAt: null,
        failedStep: 'photos.photos',
        stepsDone: ['identity.revoke-access'],
      }),
      counts,
    });
    expect(status).toMatchObject({
      phase: 'failed',
      failedStep: 'photos.photos',
      completedAt: null,
    });
  });

  it('failed with no failedStep is a run that stopped (the server went down); overdue after dueOn', () => {
    const status = bulkDeletionStatus({
      window,
      now: AFTER_DUE,
      running: false,
      run: run({ completedAt: null, failedStep: null }),
      counts,
    });
    expect(status).toMatchObject({ phase: 'failed', failedStep: null, overdue: true });
  });

  it('done: never overdue; warning only when a step was skipped', () => {
    const done = bulkDeletionStatus({ window, now: AFTER_DUE, running: false, run: run(), counts });
    expect(done).toMatchObject({ phase: 'done', overdue: false, warning: false });
    const skipped = bulkDeletionStatus({
      window,
      now: OPEN,
      running: false,
      run: run({ stepsSkipped: ['photos.photos'] }),
      counts,
    });
    expect(skipped).toMatchObject({
      phase: 'done',
      warning: true,
      stepsSkipped: ['photos.photos'],
    });
  });

  it('copies the arrays so the status never shares them with the read', () => {
    const view = run();
    const status = bulkDeletionStatus({ window, now: OPEN, running: false, run: view, counts });
    expect(status.stepsDone).not.toBe(view.stepsDone);
  });
});
