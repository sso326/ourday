/**
 * The one in-server "delete everything" job (rules.md BR4.2, BR4.4, BR4.7; infrastructure
 * design: 202 and an in-server job). It calls C7 runGuestDeletion with scope all and does not
 * make the request wait. While it works, a second start is not a new run (the answer is the
 * same running status), and U3's runner keeps runs for one subject in order anyway. The
 * "running" flag lives in this process only: after a restart an unfinished run shows as failed
 * ("stopped") and a new start resumes it with the same deletionId (U3 BR4.7).
 *
 * A finished scope-all run is not run again: the job then only logs
 * retention.delete_all.already_done (after the retention end nothing new can be recorded).
 *
 * Log lines: retention.delete_all.start {adminId, deletionId of an unfinished run or null},
 * .done {deletionId, completedAt, stepsSkipped}, .failed {deletionId, stepId, code}. The
 * per-step line is U3's `deletion.step_done`.
 */
import type { GuestDeletionStatusReader, RunGuestDeletion } from '@contracts/guest-deletion';
import { errorFields, type ServerLogger } from './logger';

export interface DeleteAllJob {
  isRunning(): boolean;
  /** Starts the run unless one is working; true when this call started it. */
  start(adminId: string, requestedOn: string): boolean;
  /** Resolves when no run is working (tests, and close). */
  settled(): Promise<void>;
}

export interface DeleteAllJobOptions {
  readonly runGuestDeletion: RunGuestDeletion;
  readonly deletionStatus: GuestDeletionStatusReader;
  readonly logger: ServerLogger;
}

export function createDeleteAllJob(options: DeleteAllJobOptions): DeleteAllJob {
  const { logger } = options;
  let working: Promise<void> | null = null;

  async function latest() {
    try {
      const read = await options.deletionStatus.latestAllDeletion();
      return read.ok ? read.value : null;
    } catch {
      return null;
    }
  }

  async function run(adminId: string, requestedOn: string): Promise<void> {
    const before = await latest();
    if (before !== null && before.completedAt !== null) {
      // Everything was deleted already, and after the retention end nothing new can arrive
      // (the guard answers 410): a second press, or a POST that came in just after the run,
      // does not run every step again (BR4.7).
      logger.info(
        { event: 'retention.delete_all.already_done', adminId, deletionId: before.deletionId },
        'delete-all already done',
      );
      return;
    }
    logger.info(
      {
        event: 'retention.delete_all.start',
        adminId,
        deletionId: before !== null && before.completedAt === null ? before.deletionId : null,
      },
      'delete-all started',
    );
    try {
      const result = await options.runGuestDeletion({
        adminId,
        scope: 'all',
        guestId: null,
        requestedOn,
      });
      const after = await latest();
      if (result.ok) {
        logger.info(
          {
            event: 'retention.delete_all.done',
            deletionId: result.value.deletionId,
            completedAt: after?.completedAt ?? null,
            stepsSkipped: after ? [...after.stepsSkipped] : [],
          },
          'delete-all done',
        );
      } else {
        logger.error(
          {
            event: 'retention.delete_all.failed',
            deletionId: after?.deletionId ?? null,
            stepId: after?.failedStep ?? null,
            code: result.error.code,
          },
          'delete-all failed',
        );
      }
    } catch (error) {
      logger.error(
        {
          event: 'retention.delete_all.failed',
          deletionId: null,
          stepId: null,
          ...errorFields(error),
        },
        'delete-all threw',
      );
    }
  }

  return {
    isRunning: () => working !== null,
    start(adminId, requestedOn) {
      if (working !== null) return false;
      working = run(adminId, requestedOn).finally(() => {
        working = null;
      });
      return true;
    },
    settled: () => working ?? Promise.resolve(),
  };
}
