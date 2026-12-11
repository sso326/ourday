/**
 * C7 guest deletion steps. Shape owned by U1, execution order owned by U3.
 * U1, U4 and U5 register steps that delete their own data; U3 runs them.
 *
 * Rules: re-running gives the same result (already removed -> removed 0);
 * order 10 (revoke access) must finish before the next step; a failing step
 * stops the run and the same deletionId resumes from the remaining steps.
 */
import type { AdminId, GuestId, Result } from './common';

export const DELETION_SCOPES = ['one', 'all'] as const;
export type DeletionScope = (typeof DELETION_SCOPES)[number];

export interface DeletionStep {
  readonly id: string;
  readonly order: number;
  deleteOne(guestId: GuestId): Promise<Result<{ removed: number }>>;
  deleteAll(): Promise<Result<{ removed: number }>>;
}

/** Known steps and their fixed order. */
export const DELETION_STEP_ORDER = {
  'identity.revoke-access': 10,
  'records.flowers-messages': 40,
  'photos.photos': 50,
  'identity.delete': 90,
} as const;

export interface GuestDeletionRegistry {
  /** Errors: DUPLICATE_STEP. */
  registerDeletionStep(step: DeletionStep): Result<void>;
}

export interface RunGuestDeletionInput {
  readonly adminId: AdminId;
  readonly scope: DeletionScope;
  /** Required for scope one; null for scope all. */
  readonly guestId: GuestId | null;
  /**
   * Korea-time date (YYYY-MM-DD) the request was received (NFR7: finish within 7 days).
   * null when there was no request, e.g. removing an inappropriate nickname (U3 [Q6] A).
   * A date after today (Korea time) is INVALID_INPUT. Widened from `string`: additive.
   */
  readonly requestedOn: string | null;
}

/**
 * Implemented by U3. Errors: NOT_ADMIN, INVALID_INPUT, STEP_FAILED, NOT_FOUND.
 * INVALID_INPUT: scope one without guestId, scope all with guestId, or a bad requestedOn.
 */
export type RunGuestDeletion = (
  input: RunGuestDeletionInput,
) => Promise<Result<{ deletionId: string; stepsDone: string[] }>>;
