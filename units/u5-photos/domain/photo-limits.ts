/**
 * U5 limits, read by the server and the guest screen alike so both check the same
 * numbers (functional-spec "화면 조각", infrastructure-specification).
 */

/** One picked or received file, 10 MB (BR2.2). */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** The whole upload request: the file plus uploadKey, consent and multipart framing. */
export const MAX_BODY_BYTES = Math.floor(10.5 * 1024 * 1024);

/** Long edge of the stored display image (BR3.2). */
export const DISPLAY_LONG_EDGE = 1600;
/** Long edge of the stored thumbnail (BR3.2, infrastructure design [Q4] A). */
export const THUMB_LONG_EDGE = 400;
/** Input pictures above this many pixels are refused before decoding (infrastructure spec). */
export const MAX_INPUT_PIXELS = 10_000_000;

/** Five saved photos per guest per minute (BR2.3). */
export const UPLOADS_PER_WINDOW = 5;
export const UPLOAD_WINDOW_MS = 60_000;

/** Server-wide processing slots, waiting places and the longest wait (BR2.7). */
export const PROCESSING_SLOTS = 2;
export const SLOT_WAITERS = 2;
export const SLOT_WAIT_MS = 10_000;
/**
 * Once a slot is held, the whole file must arrive within this time; otherwise the read
 * stops, nothing is stored and the slot goes back (BR2.7, Unit-end review 2026-12-15).
 */
export const FILE_READ_DEADLINE_MS = 60_000;

/** The open photo sheet reads the collection again this often (BR5.5). */
export const SHEET_REFRESH_MS = 30_000;
/** The guest collection holds at most this many photos, latest approval first (BR5.5). */
export const GUEST_COLLECTION_MAX = 200;

/** Signed URLs are signed at the start of the 10-minute window and open for 15 minutes (BR5.3). */
export const SIGNING_WINDOW_MS = 10 * 60_000;
export const SIGNED_URL_TTL_SECONDS = 15 * 60;

/** Upload keys the guest app makes for one picked photo (BR2.4, entities.md Photo.uploadKey). */
export const UPLOAD_KEY_MIN = 16;
export const UPLOAD_KEY_MAX = 64;
export const UPLOAD_KEY_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

export function isValidUploadKey(value: unknown): value is string {
  return typeof value === 'string' && UPLOAD_KEY_PATTERN.test(value);
}
