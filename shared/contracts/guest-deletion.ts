/**
 * C7 guest deletion steps. Shape owned by U1, execution order owned by U3.
 * U1, U4 and U5 register steps that delete their own data; U3 runs them.
 *
 * Rules: re-running gives the same result (already removed -> removed 0);
 * order 10 (revoke access) must finish before the next step; a failing step
 * stops the run and the same deletionId resumes from the remaining steps.
 *
 * Change log:
 * - GuestDeletionStatusReader added for U7's "모두 지우기" tab (U7 functional design review
 *   R-02, BR4.4, BR4.8; infrastructure design [Q2] A; U7 code generation plan Step 4): a read
 *   of the latest scope-all run, so U7 can show running, failed, done and skipped steps while
 *   the run goes on in the server. U3 implements it over its own records; no table or column
 *   is added. Additive only: runGuestDeletion is unchanged.
 *
 * Changing this folder needs a review by the other person (team.md Way of Working).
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

/**
 * One deletion run as other Units may see it. No guest id and no admin id (BR5.2): only what
 * the run did. Instants are ISO 8601 UTC strings.
 */
export interface GuestDeletionRunView {
  readonly deletionId: string;
  readonly startedAt: string;
  /** null while the run is not finished (still running, or stopped by a failed step). */
  readonly completedAt: string | null;
  /** Step ids that finished, in the order they ran. */
  readonly stepsDone: readonly string[];
  /** Known steps that were not registered and did not run, by order; empty until finished. */
  readonly stepsSkipped: readonly string[];
  /** The step that stopped an unfinished run; cleared when the run finishes. */
  readonly failedStep: string | null;
  /** The request was already more than 7 days old when the run started (NFR7). */
  readonly overSevenDays: boolean;
}

/**
 * Implemented by U3. Call it only inside a request that passed C6 requireAdmin: the caller
 * checks the admin, this read does not.
 */
export interface GuestDeletionStatusReader {
  /**
   * The unfinished scope-all run if there is one, else the scope-all run that started last,
   * else null (no "delete everything" yet). Runs for one guest are never looked at.
   * Errors: INTERNAL (retryable) when the records cannot be read.
   */
  latestAllDeletion(): Promise<Result<GuestDeletionRunView | null>>;
}
