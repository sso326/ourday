/**
 * When the frame reads, waits and skips (rules.md BR1.4, BR1.5, BR1.8). Pure functions of
 * the screen clock, shared by the guest and the venue frame.
 */
import {
  EMPTY_RETRY_MS,
  MIN_READ_INTERVAL_MS,
  PHOTO_MIN_REMAINING_MS,
  RESUME_RELOAD_AFTER_MS,
} from './festival-limits';
import type { FrameItem } from './frame-round';

/**
 * Whether a round may read the list again now, or must reuse the last list: never more
 * often than every 30 s, and always when there is no list yet (BR1.4).
 */
export function mayReadAgain(lastReadAtMs: number | null, nowMs: number): boolean {
  return lastReadAtMs === null || nowMs - lastReadAtMs >= MIN_READ_INTERVAL_MS;
}

/** A guest who resumes a round that started 4 minutes ago or more gets a fresh round (BR1.4). */
export function resumeNeedsNewRound(roundStartedAtMs: number, nowMs: number): boolean {
  return nowMs - roundStartedAtMs >= RESUME_RELOAD_AFTER_MS;
}

/** A photo can take its turn only if its URL stays open for the whole 8 s (BR1.4). */
export function isPlayable(item: FrameItem, nowMs: number): boolean {
  if (item.kind === 'message') return true;
  const closesAt = Date.parse(item.urlExpiresAt);
  return Number.isFinite(closesAt) && closesAt - nowMs >= PHOTO_MIN_REMAINING_MS;
}

/**
 * The first playable turn at or after `from`, or null when the round has none left. Photos
 * whose URL closes too soon are passed over (BR1.4); so are photos that failed to load.
 */
export function nextPlayableIndex(
  items: readonly FrameItem[],
  from: number,
  nowMs: number,
  failedPhotoIds: ReadonlySet<string> = new Set(),
): number | null {
  for (let i = Math.max(0, from); i < items.length; i += 1) {
    const item = items[i];
    if (!item) continue;
    if (item.kind === 'photo' && failedPhotoIds.has(item.photoId)) continue;
    if (isPlayable(item, nowMs)) return i;
  }
  return null;
}

/** With nothing to put on the frame, the next read is in 30 s (BR1.8). */
export const nextReadWhenEmptyMs = (): number => EMPTY_RETRY_MS;

/** Errors that mean "not allowed" rather than "try again": the frame hides then. */
const AUTH_CODES = new Set([
  'NO_CREDENTIAL',
  'CREDENTIAL_REVOKED',
  'CREDENTIAL_EXPIRED',
  'NOT_AUTHORIZED',
  'NOT_ADMIN',
  'SESSION_EXPIRED',
]);

export const isAccessError = (code: string): boolean => AUTH_CODES.has(code);
