/**
 * C9 approved photos (owner U5). Read by U6 (celebration frame, venue screen) and U7
 * (Memory Garden); U5's own guest photo sheet reads the same list.
 *
 * Rules:
 * - Only approved photos are listed. Pending, rejected and taken-down photos never
 *   appear here (FR8.5, FR9.5, U5 BR8.1). Checked by contract tests.
 * - The list is in approval order, earliest first (U5 BR8.1).
 * - `url` is a short-lived signed URL of the display image (FR8.4). The permanent
 *   address of the private bucket is never handed out; `urlExpiresAt` says until when
 *   the signed URL opens.
 * - When a signed URL cannot be made the whole call answers STORAGE_UNAVAILABLE
 *   (retryable true); U6 then runs the message frame without photos.
 * - countPhotosByGuest counts every photo of each guest, pending and rejected ones
 *   included (U5 BR8.2). It is registered as the C5 guestRecordCount column "사진" and
 *   only called inside a request that passed C6 requireAdmin.
 * - Functions never throw; unexpected failures are INTERNAL (retryable).
 *
 * Changing this folder needs a review by the other person (team.md Way of Working).
 */
import { z } from 'zod';
import type { GuestId, Result } from './common';

export const PHOTOS_READ_ERRORS = {
  /** A signed URL could not be made (storage unreachable or not configured). Retryable. */
  STORAGE_UNAVAILABLE: 'STORAGE_UNAVAILABLE',
} as const;
export type PhotosReadErrorCode = (typeof PHOTOS_READ_ERRORS)[keyof typeof PHOTOS_READ_ERRORS];

export const approvedPhotoSchema = z.object({
  photoId: z.string().min(1),
  /** The uploading guest's current nickname (C1 getGuest). */
  nickname: z.string(),
  approvedAt: z.iso.datetime(),
  /** Short-lived signed URL of the display image; never a permanent storage address. */
  url: z.string().min(1),
  urlExpiresAt: z.iso.datetime(),
});
export type ApprovedPhoto = z.infer<typeof approvedPhotoSchema>;

export interface PhotosReader {
  /** Approved photos in approval order. Errors: STORAGE_UNAVAILABLE (retryable). */
  listApprovedPhotos(): Promise<Result<ApprovedPhoto[]>>;
  /** Photos per guest in every status; a guest with none counts 0. */
  countPhotosByGuest(
    guestIds: readonly GuestId[],
  ): Promise<Result<Readonly<Record<string, number>>>>;
}
