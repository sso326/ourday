/**
 * Shared result shape for every in-server contract between Units (contract-summary.md, common).
 *
 * Rules:
 * - Contract functions never throw. Unexpected failures become
 *   `{ ok: false, error: { code: 'INTERNAL', retryable: true } }`.
 * - Consumers ignore fields they do not know.
 * - All instants are ISO 8601 UTC strings.
 *
 * Changing this folder needs a review by the other person (team.md Way of Working).
 */
import { z } from 'zod';

export interface AppError {
  /** Error code defined per contract. Consumers branch on this only. */
  readonly code: string;
  /** True when the same request may be sent again. */
  readonly retryable: boolean;
  /** Developer description. Never shown on screen as-is (screen copy is Korean, NFR5). */
  readonly message: string;
}

export type Result<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: AppError };

/** Server-made opaque guest id. Guests cannot choose or change it. */
export type GuestId = string;
export type AdminId = string;

export const MODES = ['normal', 'festival', 'memory'] as const;
export type Mode = (typeof MODES)[number];
export const modeSchema = z.enum(MODES);

export const appErrorSchema = z.object({
  code: z.string().min(1),
  retryable: z.boolean(),
  message: z.string(),
});

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function err<T = never>(code: string, message: string, retryable = false): Result<T> {
  return { ok: false, error: { code, retryable, message } };
}

/** Converts any thrown value into the INTERNAL error result (never leaks the cause text). */
export function internalError<T = never>(context: string): Result<T> {
  return err<T>('INTERNAL', `unexpected failure in ${context}`, true);
}

/** Async wrapper that guarantees the "never throws" rule for contract functions. */
export async function guard<T>(context: string, run: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await run();
  } catch {
    return internalError<T>(context);
  }
}
