/**
 * DeletionRecord storage (entities.md, BR4.3, BR4.4, BR4.6). Holds ids, dates,
 * step ids and the admin id only: never a nickname or anything else that
 * identifies the guest. At most one unfinished record per subject (unique index).
 */
import type { DeletionScope } from '@contracts/guest-deletion';
import { toDate, toDateOrNull, type Queryable } from '../db/queryable';

export interface DeletionRecordRow {
  readonly deletionId: string;
  readonly scope: DeletionScope;
  readonly subjectGuestId: string | null;
  /** Korea-time date YYYY-MM-DD, or null. */
  readonly requestedOn: string | null;
  readonly startedAt: Date;
  readonly completedAt: Date | null;
  readonly stepsDone: string[];
  /** Known steps that were not registered and did not run, order ascending (BR4.2). */
  readonly stepsSkipped: string[];
  readonly failedStep: string | null;
  readonly performedBy: string | null;
  readonly overSevenDays: boolean;
}

export type NewDeletionRecord = Omit<
  DeletionRecordRow,
  'completedAt' | 'stepsDone' | 'stepsSkipped' | 'failedStep'
>;

export const OPEN_SUBJECT_CONSTRAINT = 'deletion_record_open_subject_unique';

interface Raw {
  deletion_id: string;
  scope: string;
  subject_guest_id: string | null;
  requested_on: string | null;
  started_at: unknown;
  completed_at: unknown;
  steps_done: string[] | null;
  steps_skipped: string[] | null;
  failed_step: string | null;
  performed_by: string | null;
  over_seven_days: boolean;
}

// requested_on is read as text: pg turns a `date` into a local-midnight Date otherwise.
const COLUMNS = `deletion_id, scope, subject_guest_id, requested_on::text AS requested_on, started_at,
  completed_at, steps_done, steps_skipped, failed_step, performed_by, over_seven_days`;

function toRow(raw: Raw): DeletionRecordRow {
  return {
    deletionId: raw.deletion_id,
    scope: raw.scope === 'all' ? 'all' : 'one',
    subjectGuestId: raw.subject_guest_id,
    requestedOn: raw.requested_on,
    startedAt: toDate(raw.started_at),
    completedAt: toDateOrNull(raw.completed_at),
    stepsDone: [...(raw.steps_done ?? [])],
    stepsSkipped: [...(raw.steps_skipped ?? [])],
    failedStep: raw.failed_step,
    performedBy: raw.performed_by,
    overSevenDays: raw.over_seven_days,
  };
}

export interface DeletionRecordRepository {
  /** The unfinished record of this subject (one guest, or all), if any. */
  findOpen(scope: DeletionScope, subjectGuestId: string | null): Promise<DeletionRecordRow | null>;
  /** Throws a unique violation (OPEN_SUBJECT_CONSTRAINT) when the subject already has one open. */
  insert(record: NewDeletionRecord): Promise<DeletionRecordRow>;
  /** Appends a finished step id once. */
  markStepDone(deletionId: string, stepId: string): Promise<void>;
  markFailed(deletionId: string, stepId: string): Promise<void>;
  /**
   * Sets completedAt, clears failedStep, and saves the steps that were skipped
   * because they were not registered (BR4.2). Pass [] when none were skipped.
   */
  complete(deletionId: string, now: Date, stepsSkipped: readonly string[]): Promise<void>;
  getById(deletionId: string): Promise<DeletionRecordRow | null>;
  /**
   * The unfinished record of this scope if there is one, else the one that started last
   * (C7 status read for U7). For scope one this is across all guests.
   */
  findLatest(scope: DeletionScope): Promise<DeletionRecordRow | null>;
  /** Most recent first. */
  listRecent(limit: number): Promise<DeletionRecordRow[]>;
}

export function createDeletionRecordRepository(db: Queryable): DeletionRecordRepository {
  const one = async (sql: string, params: readonly unknown[]) => {
    const r = await db.query<Raw>(sql, params);
    const raw = r.rows[0];
    return raw ? toRow(raw) : null;
  };
  return {
    findOpen: (scope, subjectGuestId) =>
      one(
        `SELECT ${COLUMNS} FROM deletion_record
          WHERE scope = $1 AND coalesce(subject_guest_id, '') = coalesce($2::text, '')
            AND completed_at IS NULL`,
        [scope, subjectGuestId],
      ),

    async insert(record) {
      const row = await one(
        `INSERT INTO deletion_record
           (deletion_id, scope, subject_guest_id, requested_on, started_at, performed_by, over_seven_days)
         VALUES ($1, $2, $3, $4::date, $5, $6, $7)
         RETURNING ${COLUMNS}`,
        [
          record.deletionId,
          record.scope,
          record.subjectGuestId,
          record.requestedOn,
          record.startedAt,
          record.performedBy,
          record.overSevenDays,
        ],
      );
      if (!row) throw new Error('deletion record insert returned no row');
      return row;
    },

    async markStepDone(deletionId, stepId) {
      await db.query(
        `UPDATE deletion_record
            SET steps_done = CASE WHEN $2::text = ANY(steps_done) THEN steps_done
                                  ELSE array_append(steps_done, $2::text) END
          WHERE deletion_id = $1`,
        [deletionId, stepId],
      );
    },

    async markFailed(deletionId, stepId) {
      await db.query('UPDATE deletion_record SET failed_step = $2 WHERE deletion_id = $1', [
        deletionId,
        stepId,
      ]);
    },

    async complete(deletionId, now, stepsSkipped) {
      await db.query(
        `UPDATE deletion_record
            SET completed_at = $2, failed_step = NULL, steps_skipped = $3::text[]
          WHERE deletion_id = $1`,
        [deletionId, now, [...stepsSkipped]],
      );
    },

    getById: (deletionId) =>
      one(`SELECT ${COLUMNS} FROM deletion_record WHERE deletion_id = $1`, [deletionId]),

    findLatest: (scope) =>
      one(
        `SELECT ${COLUMNS} FROM deletion_record
          WHERE scope = $1
          ORDER BY (completed_at IS NULL) DESC, started_at DESC, deletion_id
          LIMIT 1`,
        [scope],
      ),

    async listRecent(limit) {
      const r = await db.query<Raw>(
        `SELECT ${COLUMNS} FROM deletion_record ORDER BY started_at DESC, deletion_id LIMIT $1`,
        [limit],
      );
      return r.rows.map(toRow);
    },
  };
}
