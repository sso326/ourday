/**
 * The admin session cookie (BR1.3, BR1.4). Separate from the guest cookie
 * (`ourday_guest`): requireAdmin reads this name only.
 *
 *   ourday_admin=<secret>; HttpOnly; Secure; SameSite=Lax; Path=/admin; Max-Age=5184000
 *
 * No Domain attribute, so the cookie stays on the exact host. Path /admin makes
 * it travel with the admin page and every /admin/api call, and never with guest
 * requests.
 */
import type { HttpRequest } from '@contracts/guest-identity';

export const ADMIN_COOKIE_NAME = 'ourday_admin';
export const ADMIN_COOKIE_PATH = '/admin';
/** Session lifetime, not extended on use (BR1.3). */
export const ADMIN_SESSION_MS = 60 * 24 * 60 * 60 * 1000;
const MAX_AGE_SECONDS = ADMIN_SESSION_MS / 1000;

/** The admin cookie value, or null when it is missing or empty. Other cookies are ignored. */
export function readAdminCookie(headers: HttpRequest['headers']): string | null {
  const raw = headers.cookie;
  const lines = Array.isArray(raw) ? raw : raw === undefined ? [] : [raw];
  for (const line of lines) {
    for (const part of line.split(';')) {
      const eq = part.indexOf('=');
      if (eq < 0 || part.slice(0, eq).trim() !== ADMIN_COOKIE_NAME) continue;
      const value = part.slice(eq + 1).trim();
      return value.length > 0 ? value : null;
    }
  }
  return null;
}

/** Set-Cookie value for a new session. The secret is base64url, so it needs no escaping. */
export function adminSessionCookie(secret: string): string {
  return [
    `${ADMIN_COOKIE_NAME}=${secret}`,
    'HttpOnly',
    'Secure',
    'SameSite=Lax',
    `Path=${ADMIN_COOKIE_PATH}`,
    `Max-Age=${MAX_AGE_SECONDS}`,
  ].join('; ');
}

/** Set-Cookie value that removes the cookie (logout, ended session). */
export function clearedAdminCookie(): string {
  return [
    `${ADMIN_COOKIE_NAME}=`,
    'HttpOnly',
    'Secure',
    'SameSite=Lax',
    `Path=${ADMIN_COOKIE_PATH}`,
    'Max-Age=0',
  ].join('; ');
}
