/**
 * Five saved photos per guest per minute (BR2.3, entities.md PhotoUploadCount).
 * Only saved photos are recorded; a refused, failed or repeated upload is not.
 * Kept in server memory only: one machine, and a restart starts from zero.
 * Times are monotonic milliseconds, so a wall-clock change does not move the window.
 */
import { UPLOAD_WINDOW_MS, UPLOADS_PER_WINDOW } from './photo-limits';

export interface UploadLimit {
  /** True when the guest has saved fewer than five photos in the last 60 seconds. */
  allows(guestId: string, nowMs: number): boolean;
  /** Records one saved photo. */
  record(guestId: string, nowMs: number): void;
  /** Drops a deleted guest's times (W5 4). */
  forget(guestId: string): void;
  /** Drops every guest's times (scope all deletion). */
  clear(): void;
  /** Saved times still inside the window, for tests and logs. */
  count(guestId: string, nowMs: number): number;
}

export function createUploadLimit(
  options: { limit?: number; windowMs?: number } = {},
): UploadLimit {
  const limit = options.limit ?? UPLOADS_PER_WINDOW;
  const windowMs = options.windowMs ?? UPLOAD_WINDOW_MS;
  const saved = new Map<string, number[]>();

  /** Keeps only the times within the window; forgets a guest with none. */
  function recent(guestId: string, nowMs: number): number[] {
    const kept = (saved.get(guestId) ?? []).filter((t) => nowMs - t < windowMs);
    if (kept.length === 0) saved.delete(guestId);
    else saved.set(guestId, kept);
    return kept;
  }

  return {
    allows: (guestId, nowMs) => recent(guestId, nowMs).length < limit,
    record(guestId, nowMs) {
      saved.set(guestId, [...recent(guestId, nowMs), nowMs]);
    },
    forget: (guestId) => void saved.delete(guestId),
    clear: () => saved.clear(),
    count: (guestId, nowMs) => recent(guestId, nowMs).length,
  };
}
