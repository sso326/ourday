/**
 * GardenSettings storage: one row (settings_id 1). Made at server start when
 * missing (BR2.7); every change locks the row, decides, and saves with
 * version + 1 (BR2.6).
 */
import { z } from 'zod';
import { modeSchema, type Mode } from '@contracts/common';
import type { UndoSnapshot } from '../../domain/mode-transition';
import { toDate, toDateOrNull, type Queryable } from '../db/queryable';

export type { UndoSnapshot };

/** Checks the stored undo snapshot (BR2.3). U3-internal; never in C2. */
export const undoSnapshotSchema = z.object({
  mode: modeSchema,
  festivalEndedAt: z.iso.datetime().nullable(),
});

export interface GardenSettingsRow {
  readonly mode: Mode;
  readonly photoUploadsOpen: boolean;
  readonly modeChangedAt: Date;
  readonly modeChangedBy: string | null;
  readonly undoableUntil: Date | null;
  readonly undoSnapshot: UndoSnapshot | null;
  readonly festivalEndedAt: Date | null;
  readonly version: number;
}

/** The fields a change may set; version is managed by save(). */
export type GardenSettingsValues = Omit<GardenSettingsRow, 'version'>;

interface Raw {
  mode: string;
  photo_uploads_open: boolean;
  mode_changed_at: unknown;
  mode_changed_by: string | null;
  undoable_until: unknown;
  undo_snapshot: unknown;
  festival_ended_at: unknown;
  version: number | string;
}

const COLUMNS =
  'mode, photo_uploads_open, mode_changed_at, mode_changed_by, undoable_until, undo_snapshot, festival_ended_at, version';

function toRow(raw: Raw): GardenSettingsRow {
  const snapshotJson =
    typeof raw.undo_snapshot === 'string'
      ? (JSON.parse(raw.undo_snapshot) as unknown)
      : raw.undo_snapshot;
  return {
    // A stored value outside the three modes is refused by the table check; parse throws otherwise.
    mode: modeSchema.parse(raw.mode),
    photoUploadsOpen: raw.photo_uploads_open,
    modeChangedAt: toDate(raw.mode_changed_at),
    modeChangedBy: raw.mode_changed_by,
    undoableUntil: toDateOrNull(raw.undoable_until),
    undoSnapshot:
      snapshotJson === null || snapshotJson === undefined
        ? null
        : undoSnapshotSchema.parse(snapshotJson),
    festivalEndedAt: toDateOrNull(raw.festival_ended_at),
    version: Number(raw.version),
  };
}

export class GardenSettingsVersionConflict extends Error {
  override readonly name = 'GardenSettingsVersionConflict';
}

export interface GardenSettingsRepository {
  /** Creates the row with the BR2.7 defaults when missing; never changes an existing row. */
  ensure(now: Date): Promise<GardenSettingsRow>;
  /** Locks the row for this transaction and reads it (SELECT ... FOR UPDATE). */
  lockForUpdate(): Promise<GardenSettingsRow | null>;
  /** Saves values with version + 1. Throws GardenSettingsVersionConflict when the version moved. */
  save(values: GardenSettingsValues, expectedVersion: number): Promise<GardenSettingsRow>;
}

export function createGardenSettingsRepository(db: Queryable): GardenSettingsRepository {
  return {
    async ensure(now) {
      await db.query(
        `INSERT INTO garden_settings (settings_id, mode, photo_uploads_open, mode_changed_at, version)
         VALUES (1, 'normal', false, $1, 0)
         ON CONFLICT (settings_id) DO NOTHING`,
        [now],
      );
      const r = await db.query<Raw>(
        `SELECT ${COLUMNS} FROM garden_settings WHERE settings_id = $1`,
        [1],
      );
      const raw = r.rows[0];
      if (!raw) throw new Error('garden settings row missing after ensure');
      return toRow(raw);
    },

    async lockForUpdate() {
      const r = await db.query<Raw>(
        `SELECT ${COLUMNS} FROM garden_settings WHERE settings_id = $1 FOR UPDATE`,
        [1],
      );
      const raw = r.rows[0];
      return raw ? toRow(raw) : null;
    },

    async save(values, expectedVersion) {
      const r = await db.query<Raw>(
        `UPDATE garden_settings SET
           mode = $1, photo_uploads_open = $2, mode_changed_at = $3, mode_changed_by = $4,
           undoable_until = $5, undo_snapshot = $6::jsonb, festival_ended_at = $7,
           version = version + 1
         WHERE settings_id = 1 AND version = $8
         RETURNING ${COLUMNS}`,
        [
          values.mode,
          values.photoUploadsOpen,
          values.modeChangedAt,
          values.modeChangedBy,
          values.undoableUntil,
          values.undoSnapshot === null ? null : JSON.stringify(values.undoSnapshot),
          values.festivalEndedAt,
          expectedVersion,
        ],
      );
      const raw = r.rows[0];
      if (!raw) throw new GardenSettingsVersionConflict('garden settings changed meanwhile');
      return toRow(raw);
    },
  };
}
