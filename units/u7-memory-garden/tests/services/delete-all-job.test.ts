// rules.md BR4.2, BR4.4, BR4.7: one in-server job, C7 scope all, logs with ids only.
import { describe, expect, it } from 'vitest';
import { err, ok, type Result } from '@contracts/common';
import type { GuestDeletionRunView, RunGuestDeletionInput } from '@contracts/guest-deletion';
import { createDeleteAllJob } from '../../server/delete-all-job';
import { createCapturingLogger } from '../support/capturing-logger';

const view = (over: Partial<GuestDeletionRunView> = {}): GuestDeletionRunView => ({
  deletionId: 'del-1',
  startedAt: '2028-02-28T00:00:00.000Z',
  completedAt: '2028-02-28T00:00:01.000Z',
  stepsDone: ['identity.revoke-access'],
  stepsSkipped: [],
  failedStep: null,
  overSevenDays: false,
  ...over,
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe('createDeleteAllJob', () => {
  it('calls C7 once with scope all and the requested date, without making the caller wait', async () => {
    const logger = createCapturingLogger();
    const gate = deferred<Result<{ deletionId: string; stepsDone: string[] }>>();
    const calls: RunGuestDeletionInput[] = [];
    let latest: GuestDeletionRunView | null = null;
    const job = createDeleteAllJob({
      runGuestDeletion: (input) => {
        calls.push(input);
        return gate.promise;
      },
      deletionStatus: { latestAllDeletion: async () => ok(latest) },
      logger,
    });
    expect(job.start('admin-1', '2028-02-28')).toBe(true);
    expect(job.isRunning()).toBe(true);
    expect(job.start('admin-2', '2028-02-28')).toBe(false);
    await Promise.resolve();
    await Promise.resolve();
    expect(calls).toEqual([
      { adminId: 'admin-1', scope: 'all', guestId: null, requestedOn: '2028-02-28' },
    ]);
    latest = view({ stepsSkipped: ['photos.photos'] });
    gate.resolve(ok({ deletionId: 'del-1', stepsDone: ['identity.revoke-access'] }));
    await job.settled();
    expect(job.isRunning()).toBe(false);
    expect(logger.find('retention.delete_all.start')[0]?.obj).toEqual({
      event: 'retention.delete_all.start',
      adminId: 'admin-1',
      deletionId: null,
    });
    expect(logger.find('retention.delete_all.done')[0]?.obj).toEqual({
      event: 'retention.delete_all.done',
      deletionId: 'del-1',
      completedAt: '2028-02-28T00:00:01.000Z',
      stepsSkipped: ['photos.photos'],
    });
  });

  it('names the unfinished run it resumes in the start line', async () => {
    const logger = createCapturingLogger();
    const job = createDeleteAllJob({
      runGuestDeletion: async () => ok({ deletionId: 'del-7', stepsDone: [] }),
      deletionStatus: {
        latestAllDeletion: async () => ok(view({ deletionId: 'del-7', completedAt: null })),
      },
      logger,
    });
    job.start('admin-1', '2028-02-28');
    await job.settled();
    expect(logger.find('retention.delete_all.start')[0]?.obj.deletionId).toBe('del-7');
  });

  it('logs a failed step with its step id and code, then can start again', async () => {
    const logger = createCapturingLogger();
    let runs = 0;
    const job = createDeleteAllJob({
      runGuestDeletion: async () => {
        runs += 1;
        return runs === 1
          ? err('STEP_FAILED', 'deletion step photos.photos failed', true)
          : ok({ deletionId: 'del-1', stepsDone: [] });
      },
      deletionStatus: {
        latestAllDeletion: async () =>
          ok(view({ completedAt: null, failedStep: runs === 1 ? 'photos.photos' : null })),
      },
      logger,
    });
    job.start('admin-1', '2028-02-28');
    await job.settled();
    expect(logger.find('retention.delete_all.failed')[0]?.obj).toEqual({
      event: 'retention.delete_all.failed',
      deletionId: 'del-1',
      stepId: 'photos.photos',
      code: 'STEP_FAILED',
    });
    expect(job.start('admin-1', '2028-02-28')).toBe(true);
    await job.settled();
    expect(runs).toBe(2);
  });

  it('survives C7 or the status read throwing, and logs no error message', async () => {
    const logger = createCapturingLogger();
    const job = createDeleteAllJob({
      runGuestDeletion: async () => {
        throw new Error('connection to db at host:5432 with password=hunter2');
      },
      deletionStatus: {
        latestAllDeletion: async () => {
          throw new Error('read failed');
        },
      },
      logger,
    });
    job.start('admin-1', '2028-02-28');
    await job.settled();
    expect(job.isRunning()).toBe(false);
    expect(logger.find('retention.delete_all.failed')[0]?.obj).toMatchObject({
      errorName: 'Error',
    });
    expect(logger.text()).not.toContain('hunter2');
  });

  it('does not run again when the last scope-all run finished', async () => {
    const logger = createCapturingLogger();
    let runs = 0;
    const job = createDeleteAllJob({
      runGuestDeletion: async () => {
        runs += 1;
        return ok({ deletionId: 'del-1', stepsDone: [] });
      },
      deletionStatus: { latestAllDeletion: async () => ok(view()) },
      logger,
    });
    expect(job.start('admin-1', '2028-02-28')).toBe(true);
    await job.settled();
    expect(runs).toBe(0);
    expect(logger.find('retention.delete_all.already_done')[0]?.obj).toEqual({
      event: 'retention.delete_all.already_done',
      adminId: 'admin-1',
      deletionId: 'del-1',
    });
    expect(logger.find('retention.delete_all.start')).toEqual([]);
  });

  it('settled() resolves at once when nothing runs', async () => {
    const job = createDeleteAllJob({
      runGuestDeletion: async () => ok({ deletionId: 'x', stepsDone: [] }),
      deletionStatus: { latestAllDeletion: async () => ok(null) },
      logger: createCapturingLogger(),
    });
    await expect(job.settled()).resolves.toBeUndefined();
  });
});
