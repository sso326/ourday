/**
 * C7 runGuestDeletion (BR4.1-BR4.9). Runs the registered steps by order,
 * revoke-access first; a failing step stops the run and the same deletionId
 * resumes from the remaining steps. The same subject runs one at a time in this
 * process, and the open-record unique index guards it once more (BR4.7).
 *
 * Known steps (DELETION_STEP_ORDER) that are not registered do not run. When the
 * run completes their ids are saved as stepsSkipped, by order, and logged with
 * `deletion.completed`, so a deletion never ends as a plain "done" while flowers,
 * messages or photos were left (BR4.2).
 *
 * Two views of the same runner: `createGuestDeletionRunner` gives U3's admin API
 * the outcome with stepsSkipped; `toRunGuestDeletion` gives other Units the C7
 * shape `{ deletionId, stepsDone }` unchanged.
 *
 * Records and logs carry ids, dates and step ids only, never a nickname (BR4.6).
 */
import { randomUUID } from 'node:crypto';
import { err, guard, ok, type Result } from '@contracts/common';
import {
  DELETION_STEP_ORDER,
  type DeletionStep,
  type RunGuestDeletion,
  type RunGuestDeletionInput,
} from '@contracts/guest-deletion';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import { isOverSevenDays, parseRequestedOn } from '../../domain/requested-on';
import type { Clock } from '../clock';
import { isUniqueViolation, type Database } from '../db/queryable';
import { errorFields, silentLogger, type ServerLogger } from '../logger';
import { createKeyedSerialQueue } from '../serial-queue';
import type { DeletionRegistry } from './deletion-registry';
import {
  createDeletionRecordRepository,
  OPEN_SUBJECT_CONSTRAINT,
  type DeletionRecordRow,
} from './deletion-record-repository';

export interface GuestDeletionDeps {
  readonly db: Database;
  readonly clock: Clock;
  readonly registry: Pick<DeletionRegistry, 'steps'>;
  /** C1 getGuest, owned by U1. */
  readonly guests: Pick<GuestIdentityApi, 'getGuest'>;
  readonly logger?: ServerLogger;
}

/** A finished run as U3's admin API sees it. */
export interface GuestDeletionOutcome {
  readonly deletionId: string;
  readonly stepsDone: string[];
  /** Known steps that were not registered and did not run, order ascending (BR4.2). */
  readonly stepsSkipped: string[];
}

/** Same errors as C7 RunGuestDeletion. */
export type GuestDeletionRunner = (
  input: RunGuestDeletionInput,
) => Promise<Result<GuestDeletionOutcome>>;

/** Every known step id, by DELETION_STEP_ORDER. */
const KNOWN_STEP_IDS: readonly string[] = Object.entries(DELETION_STEP_ORDER)
  .sort(([, a], [, b]) => a - b)
  .map(([id]) => id);

/** Known steps that are neither registered nor already done, by order (BR4.2). */
export function skippedStepIds(
  registered: readonly DeletionStep[],
  done: readonly string[],
): string[] {
  const present = new Set(registered.map((s) => s.id));
  return KNOWN_STEP_IDS.filter((id) => !present.has(id) && !done.includes(id));
}

type Subject = { scope: 'one'; guestId: string } | { scope: 'all'; guestId: null };

function subjectOf(input: RunGuestDeletionInput): Subject | null {
  if (input.scope === 'one') {
    return typeof input.guestId === 'string' && input.guestId.length > 0
      ? { scope: 'one', guestId: input.guestId }
      : null;
  }
  if (input.scope === 'all') return input.guestId === null ? { scope: 'all', guestId: null } : null;
  return null;
}

async function runStep(step: DeletionStep, subject: Subject): Promise<Result<{ removed: number }>> {
  try {
    return subject.scope === 'one' ? await step.deleteOne(subject.guestId) : await step.deleteAll();
  } catch {
    return err('THROWN', `step ${step.id} threw`, true);
  }
}

/** The C7 view of a runner: `{ deletionId, stepsDone }` only, errors as they are. */
export function toRunGuestDeletion(runner: GuestDeletionRunner): RunGuestDeletion {
  return async (input) => {
    const result = await runner(input);
    if (!result.ok) return result;
    return ok({ deletionId: result.value.deletionId, stepsDone: result.value.stepsDone });
  };
}

/** A C7 runGuestDeletion with its own runner (tests and single users). */
export function createGuestDeletion(deps: GuestDeletionDeps): RunGuestDeletion {
  return toRunGuestDeletion(createGuestDeletionRunner(deps));
}

export function createGuestDeletionRunner(deps: GuestDeletionDeps): GuestDeletionRunner {
  const { db, clock, registry, guests } = deps;
  const logger = deps.logger ?? silentLogger;
  const records = createDeletionRecordRepository(db);
  const queue = createKeyedSerialQueue();

  /** The subject's open record, or a new one; NOT_FOUND when a new one has no guest (BR4.1, BR4.3). */
  async function openRecord(
    subject: Subject,
    input: RunGuestDeletionInput,
    requestedOn: string | null,
  ): Promise<Result<{ record: DeletionRecordRow; resumed: boolean }>> {
    const open = await records.findOpen(subject.scope, subject.guestId);
    if (open) return ok({ record: open, resumed: true });

    if (subject.scope === 'one') {
      const guest = await guests.getGuest(subject.guestId);
      if (!guest.ok) {
        return guest.error.code === 'NOT_FOUND'
          ? err('NOT_FOUND', 'guest not found')
          : { ok: false, error: guest.error };
      }
    }
    const now = clock.now();
    try {
      const record = await records.insert({
        deletionId: randomUUID(),
        scope: subject.scope,
        subjectGuestId: subject.guestId,
        requestedOn,
        startedAt: now,
        performedBy: input.adminId,
        overSevenDays: isOverSevenDays(requestedOn, now),
      });
      return ok({ record, resumed: false });
    } catch (error) {
      // Another server process opened one meanwhile: carry on with that one.
      if (!isUniqueViolation(error, OPEN_SUBJECT_CONSTRAINT)) throw error;
      const raced = await records.findOpen(subject.scope, subject.guestId);
      if (!raced) throw error;
      return ok({ record: raced, resumed: true });
    }
  }

  async function execute(
    subject: Subject,
    input: RunGuestDeletionInput,
    requestedOn: string | null,
  ): Promise<Result<GuestDeletionOutcome>> {
    const opened = await openRecord(subject, input, requestedOn);
    if (!opened.ok) return opened;
    const { record, resumed } = opened.value;
    const { deletionId } = record;
    const logBase = { deletionId, scope: subject.scope, subjectGuestId: subject.guestId };
    logger.info(
      { event: 'deletion.started', ...logBase, resumed, adminId: input.adminId },
      'deletion started',
    );

    const done = [...record.stepsDone];
    const steps = registry.steps();
    for (const step of steps) {
      if (done.includes(step.id)) continue;
      const result = await runStep(step, subject);
      if (!result.ok) {
        await records.markFailed(deletionId, step.id);
        logger.error(
          { event: 'deletion.step_failed', ...logBase, stepId: step.id, code: result.error.code },
          'deletion step failed',
        );
        return err('STEP_FAILED', `deletion step ${step.id} failed`, true);
      }
      await records.markStepDone(deletionId, step.id);
      done.push(step.id);
      logger.info(
        { event: 'deletion.step_done', ...logBase, stepId: step.id, removed: result.value.removed },
        'deletion step done',
      );
    }

    const skipped = skippedStepIds(steps, done);
    await records.complete(deletionId, clock.now(), skipped);
    logger.info(
      { event: 'deletion.completed', ...logBase, stepsDone: done, stepsSkipped: skipped },
      'deletion completed',
    );
    return ok({ deletionId, stepsDone: done, stepsSkipped: skipped });
  }

  return (input) =>
    guard('runGuestDeletion', async () => {
      if (typeof input.adminId !== 'string' || input.adminId.length === 0) {
        return err('NOT_ADMIN', 'adminId is required');
      }
      const subject = subjectOf(input);
      if (!subject) return err('INVALID_INPUT', 'scope one needs a guestId; scope all takes none');
      const requestedOn = parseRequestedOn(input.requestedOn, clock.now());
      if (!requestedOn.ok) return requestedOn;

      const key = subject.scope === 'one' ? `one:${subject.guestId}` : 'all';
      return queue.run(key, () =>
        guard('runGuestDeletion', async () => {
          try {
            return await execute(subject, input, requestedOn.value);
          } catch (error) {
            logger.error(
              {
                event: 'deletion.internal_error',
                scope: subject.scope,
                subjectGuestId: subject.guestId,
                ...errorFields(error),
              },
              'deletion could not run',
            );
            throw error;
          }
        }),
      );
    });
}
