/**
 * Signing window (BR5.3, infrastructure design [Q3] A). A signed URL is signed at the
 * start of the 10-minute window `now` falls in and is valid for 15 minutes, so:
 * - two reads in the same window get the same URL (the browser does not fetch again);
 * - a URL handed out always has more than 5 minutes left;
 * - nothing is signed with a future time.
 */
import { SIGNED_URL_TTL_SECONDS, SIGNING_WINDOW_MS } from './photo-limits';

export interface SigningWindow {
  /** Start of the current window; the signing time. Never after `now`. */
  readonly signingDate: Date;
  /** signingDate + 15 minutes. */
  readonly expiresAt: Date;
  readonly expiresInSeconds: number;
}

export function signingWindow(now: Date): SigningWindow {
  const start = Math.floor(now.getTime() / SIGNING_WINDOW_MS) * SIGNING_WINDOW_MS;
  return {
    signingDate: new Date(start),
    expiresAt: new Date(start + SIGNED_URL_TTL_SECONDS * 1000),
    expiresInSeconds: SIGNED_URL_TTL_SECONDS,
  };
}
