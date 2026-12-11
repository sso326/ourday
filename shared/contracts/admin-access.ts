/**
 * C6 admin access (owner U3). Consumers: U4, U5, U6, U7.
 * The admin check lives in one place (U3 AdminAccess); other Units call
 * requireAdmin before any admin-only work (FR11.2).
 *
 * Rules:
 * - requireAdmin reads the admin session cookie only. A guest credential never
 *   passes (BR1.4). There is no web sign-up or password reset (FR11.1, BR1.8).
 * - Every admin API, and every connection that needs the admin check, lives under
 *   /admin, so the admin cookie (Path=/admin) travels with it. Admin APIs live
 *   under /admin/api, including those of U4, U5 and U6 (BR1.9, U3 [Q3] A).
 * - When the store cannot be reached the result is INTERNAL (retryable) and the
 *   request does not pass.
 *
 * Changing this folder needs a review by the other person (team.md Way of Working).
 */
import type { AdminId, Result } from './common';
import type { HttpRequest } from './guest-identity';

/** The admin console page. */
export const ADMIN_PAGE_PATH = '/admin';
/** Every admin API (U3 and other Units) is registered under this prefix (BR1.9). */
export const ADMIN_API_PREFIX = '/admin/api';

export const ADMIN_ACCESS_ERRORS = {
  /** No admin cookie, unknown or revoked session, or a guest credential only. */
  NOT_ADMIN: 'NOT_ADMIN',
  /** The admin session is older than its 60-day lifetime. */
  SESSION_EXPIRED: 'SESSION_EXPIRED',
} as const;
export type AdminAccessErrorCode = (typeof ADMIN_ACCESS_ERRORS)[keyof typeof ADMIN_ACCESS_ERRORS];

export interface AdminAccessApi {
  /** Errors: NOT_ADMIN, SESSION_EXPIRED (INTERNAL when the store fails; never passes then). */
  requireAdmin(request: HttpRequest): Promise<Result<{ adminId: AdminId }>>;
}
