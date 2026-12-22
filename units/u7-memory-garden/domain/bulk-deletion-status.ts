/**
 * BulkDeletionStatus (entities.md; rules.md BR4.2 to BR4.5, BR4.7): what the admin tab shows,
 * made from the retention window, the server time, the in-server job flag and the C7 status
 * read. Nothing here is stored: "running" lives in the server's memory, the run itself in C7.
 * - before:  now is before closesAt (delete-all is refused).
 * - running: the in-server job is working.
 * - open:    the window is open and no scope-all run was recorded.
 * - failed:  a run is unfinished and the job is not working (a step failed, or the server went
 *            down mid-run: failedStep is null then, shown as "stopped").
 * - done:    the run finished; warning when a known step was skipped (not registered).
 * overdue is for open and failed when today in Korea is after dueOn.
 */
import type { GuestDeletionRunView } from '@contracts/guest-deletion';
import {
  daysLeft,
  hasClosed,
  isPastDue,
  koreanDate,
  type RetentionWindow,
} from './retention-window';

export type BulkDeletionPhase = 'before' | 'open' | 'running' | 'failed' | 'done';

export interface DeletionCounts {
  readonly guests: number;
  readonly flowers: number;
  readonly photos: number;
}

export interface BulkDeletionStatus {
  readonly phase: BulkDeletionPhase;
  readonly overdue: boolean;
  /** done with a skipped step (BR4.2). */
  readonly warning: boolean;
  readonly closesAt: string;
  readonly requestedOn: string;
  readonly dueOn: string;
  /** Korea-time date of the server time. */
  readonly today: string;
  readonly daysLeft: number;
  /** The server time the status was made at (the tab shows times against it). */
  readonly serverTime: string;
  readonly deletionId: string | null;
  readonly stepsDone: readonly string[];
  readonly stepsSkipped: readonly string[];
  readonly failedStep: string | null;
  readonly completedAt: string | null;
  /** null when a count could not be read (BR4.3). */
  readonly counts: DeletionCounts | null;
}

export interface StatusInput {
  readonly window: RetentionWindow;
  readonly now: Date;
  readonly running: boolean;
  readonly run: GuestDeletionRunView | null;
  readonly counts: DeletionCounts | null;
}

export function bulkDeletionPhase(input: Omit<StatusInput, 'counts'>): BulkDeletionPhase {
  if (!hasClosed(input.window, input.now)) return 'before';
  if (input.running) return 'running';
  if (input.run === null) return 'open';
  return input.run.completedAt === null ? 'failed' : 'done';
}

export function bulkDeletionStatus(input: StatusInput): BulkDeletionStatus {
  const phase = bulkDeletionPhase(input);
  const run = phase === 'before' ? null : input.run;
  return {
    phase,
    overdue: (phase === 'open' || phase === 'failed') && isPastDue(input.window, input.now),
    warning: phase === 'done' && (run?.stepsSkipped.length ?? 0) > 0,
    closesAt: input.window.closesAt,
    requestedOn: input.window.requestedOn,
    dueOn: input.window.dueOn,
    today: koreanDate(input.now),
    daysLeft: daysLeft(input.window, input.now),
    serverTime: input.now.toISOString(),
    deletionId: run?.deletionId ?? null,
    stepsDone: run ? [...run.stepsDone] : [],
    stepsSkipped: run ? [...run.stepsSkipped] : [],
    failedStep: run?.failedStep ?? null,
    completedAt: run?.completedAt ?? null,
    counts: input.counts,
  };
}
