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

/** Implemented by U3 (GardenOperations). Listed here so the shape is fixed. */
export interface GardenStateWriter {
  /** Errors: NOT_ADMIN, MODE_TRANSITION_NOT_ALLOWED, UNDO_WINDOW_CLOSED. */
  changeMode(adminId: AdminId, to: Mode): Promise<Result<GardenState>>;
  /** Errors: NOT_ADMIN. */
  setPhotoUploadsOpen(adminId: AdminId, open: boolean): Promise<Result<GardenState>>;
  /** Errors: NOT_ADMIN, INVALID_INPUT. */
  updateWeddingInfo(adminId: AdminId, info: WeddingInfo): Promise<Result<GardenState>>;
}
