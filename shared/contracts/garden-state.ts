/**
 * C2 garden state. Shape owned by U1, values and change rules owned by U3.
 * U1 only reads it (BR8.1).
 */
import { z } from 'zod';
import { modeSchema, type AdminId, type Mode, type Result } from './common';

export const weddingInfoSchema = z.object({
  /** 2027-02-27 */
  weddingDate: z.string(),
  venueName: z.string(),
  /** Invitation service address (D-014). */
  invitationUrl: z.string(),
  /** Retention end 2028-02-27 (FR10.3). */
  retentionUntil: z.string(),
  /** Unresolved copy for the deletion contact. */
  deletionContact: z.string(),
});
export type WeddingInfo = z.infer<typeof weddingInfoSchema>;

export const gardenStateSchema = z.object({
  mode: modeSchema,
  photoUploadsOpen: z.boolean(),
  modeChangedAt: z.iso.datetime().nullable(),
  undoableUntil: z.iso.datetime().nullable(),
  festivalEndedAt: z.iso.datetime().nullable(),
  weddingInfo: weddingInfoSchema,
});
export type GardenState = z.infer<typeof gardenStateSchema>;

/** What U1 and other readers depend on. */
export interface GardenStateReader {
  getGardenState(): Promise<Result<GardenState>>;
}

/**
 * Implemented by U3 (GardenOperations). Listed here so the shape is fixed.
 * Callers pass an adminId only after C6 requireAdmin passed; an empty adminId is NOT_ADMIN.
 * A request that changes nothing (same mode, same switch value) succeeds with the
 * current state and sends no gardenStateChanged.
 *
 * Change log (U3 functional design review, Major 2): UNDO_WINDOW_CLOSED moved from
 * changeMode to the new undoModeChange; updateWeddingInfo answers NOT_SUPPORTED in R1
 * (wedding info comes from server configuration only, U3 BR3.4).
 */
export interface GardenStateWriter {
  /** Errors: NOT_ADMIN, MODE_TRANSITION_NOT_ALLOWED. */
  changeMode(adminId: AdminId, to: Mode): Promise<Result<GardenState>>;
  /** Undoes a Festival start or end within one minute. Errors: NOT_ADMIN, UNDO_WINDOW_CLOSED. */
  undoModeChange(adminId: AdminId): Promise<Result<GardenState>>;
  /** Errors: NOT_ADMIN. */
  setPhotoUploadsOpen(adminId: AdminId, open: boolean): Promise<Result<GardenState>>;
  /** Errors: NOT_ADMIN, INVALID_INPUT, NOT_SUPPORTED (R1 always answers NOT_SUPPORTED). */
  updateWeddingInfo(adminId: AdminId, info: WeddingInfo): Promise<Result<GardenState>>;
}
