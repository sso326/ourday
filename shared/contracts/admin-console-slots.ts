/**
 * C5 admin console slots (owner U3). Users: U4 (messages tab, flower/message
 * counts), U5 (photo tab, photo counts), U6 (mode tab).
 *
 * Rules:
 * - Tabs are screen pieces in the admin bundle; they are registered there before
 *   the console mounts. Record-count columns are registered on the server at
 *   composition time. A duplicate id is refused with DUPLICATE_ID and the app
 *   does not start (BR5.1).
 * - Tabs and columns are ordered by `order`, then by `id` (BR5.1).
 * - A tab's server actions call C6 requireAdmin first; count functions are only
 *   called inside a request that passed requireAdmin (BR1.9, BR5.3).
 * - U3 never calls U4/U5 code directly; a Unit that is not there yet simply has
 *   no tab or column.
 * - Screen copy is Korean only (NFR5). The admin console uses no pixel art (BR5.5).
 *
 * Changing this folder needs a review by the other person (team.md Way of Working).
 */
import type { ComponentType } from 'react';
import type { GuestId, Result } from './common';

export const ADMIN_SLOT_ERRORS = {
  DUPLICATE_ID: 'DUPLICATE_ID',
  INVALID_REGISTRATION: 'INVALID_REGISTRATION',
} as const;

/** Why the console must go back to the login screen (C6 errors). */
export type AdminSessionEndReason = 'NOT_ADMIN' | 'SESSION_EXPIRED';

export type AdminHttpMethod = 'GET' | 'POST';

/**
 * How a tab piece calls admin APIs. `path` is relative to ADMIN_API_PREFIX
 * (for example '/messages'). The client sends the admin cookie, JSON in and out,
 * and never throws: a network failure is `{ code: 'NETWORK', retryable: true }`.
 * A NOT_ADMIN or SESSION_EXPIRED answer also tells the shell, which shows login.
 */
export interface AdminApiClient {
  request<T>(method: AdminHttpMethod, path: string, body?: unknown): Promise<Result<T>>;
}

export interface AdminTabProps {
  readonly api: AdminApiClient;
  /** Call when the piece learns the session ended some other way. */
  onSessionEnded(reason: AdminSessionEndReason): void;
}

export type AdminTabComponent = ComponentType<AdminTabProps>;

export interface AdminTabRegistration {
  readonly id: string;
  readonly order: number;
  /** Korean tab label. */
  readonly label: string;
  readonly component: AdminTabComponent;
}

/** Registration surface in the admin bundle. Errors: DUPLICATE_ID, INVALID_REGISTRATION. */
export interface AdminConsoleSlots {
  registerAdminTab(registration: AdminTabRegistration): Result<void>;
}

export interface GuestRecordCountRegistration {
  readonly id: string;
  readonly order: number;
  /** Korean column label, for example 꽃, 메시지, 사진. */
  readonly label: string;
  /** Counts for the given guests. A guest missing from the answer counts as 0. */
  countByGuest(guestIds: readonly GuestId[]): Promise<Result<Readonly<Record<string, number>>>>;
}

/** Server-side registration surface. Errors: DUPLICATE_ID, INVALID_REGISTRATION. */
export interface GuestRecordCountRegistry {
  registerGuestRecordCount(registration: GuestRecordCountRegistration): Result<void>;
}
