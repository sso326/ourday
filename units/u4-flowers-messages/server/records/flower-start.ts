/**
 * The flower list at server start (BR1.5, BR1.6, infrastructure-specification
 * "메모리 목록과 데이터베이스를 맞추는 규칙").
 *
 * - One read waits at most 2 s; a read that takes longer counts as failed (TIMEOUT).
 * - A failed read is tried again after 1 s, then after 2 s: three reads in all.
 *   The worst case is 2 + 1 + 2 + 2 + 2 = 9 s, inside Fly's 10 s health-check grace
 *   period (fly.toml), so reading again never makes the whole server fail its check.
 * - Before each new read: `flowers.load_retry` (warn) with the read about to run
 *   (attempt 2 or 3) and the code of the read that failed.
 * - When all three fail: `flowers.disabled` (error) with attempts and the last code,
 *   and the answer is "off" (no list at all, never an empty one).
 * - A stored spot that is not on the map (BR1.5) gives the same answer on every read,
 *   so it is not read again: it stays a start failure (SPOT_MISMATCH).
 *
 * The waits and the per-read deadline come in as `timers`, so tests run instantly.
 */
import { err, ok, type Result } from '@contracts/common';
import type { FlowerRecord } from './flower-repository';
import { storeFromRows, type FlowerStore, type FlowerStoreDeps } from './flower-store';

/** How long one read may take. */
export const START_READ_TIMEOUT_MS = 2_000;
/** Waits before the second and the third read. */
export const START_RETRY_WAITS_MS: readonly number[] = [1_000, 2_000];
/** The code of a read that ran past START_READ_TIMEOUT_MS. */
export const READ_TIMEOUT = 'TIMEOUT';

export interface StartTimers {
  /** Resolves after `ms`: the wait between two reads. */
  wait(ms: number): Promise<void>;
  /** Resolves when one read has run `ms` too long. */
  readDeadline(ms: number): Promise<void>;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Real timers. A deadline left behind by a read that finished first just ends on its own. */
export const systemStartTimers: StartTimers = { wait: sleep, readDeadline: sleep };

export type FlowerStart =
  | { readonly kind: 'on'; readonly store: FlowerStore }
  | { readonly kind: 'off'; readonly attempts: number; readonly code: string };

export interface FlowerStartDeps extends FlowerStoreDeps {
  readonly timers?: StartTimers;
  readonly readTimeoutMs?: number;
  readonly retryWaitsMs?: readonly number[];
}

/** One read, bounded by the deadline. Never throws (repo.loadAll never does). */
async function readOnce(
  deps: FlowerStartDeps,
  timers: StartTimers,
): Promise<Result<FlowerRecord[]>> {
  const timeout = timers
    .readDeadline(deps.readTimeoutMs ?? START_READ_TIMEOUT_MS)
    .then(() => err<FlowerRecord[]>(READ_TIMEOUT, 'reading the flowers took too long', true));
  return Promise.race([deps.repo.loadAll(), timeout]);
}

/**
 * "on" with the list, or "off" after three failed reads. A Result error only for
 * SPOT_MISMATCH (BR1.5), which must stop the server.
 */
export async function startFlowerStore(deps: FlowerStartDeps): Promise<Result<FlowerStart>> {
  const timers = deps.timers ?? systemStartTimers;
  const waits = deps.retryWaitsMs ?? START_RETRY_WAITS_MS;
  const attempts = waits.length + 1;
  let lastCode = 'INTERNAL';
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    if (attempt > 1) {
      deps.logger.warn({ event: 'flowers.load_retry', attempt, code: lastCode });
      await timers.wait(waits[attempt - 2] ?? 0);
    }
    const read = await readOnce(deps, timers);
    if (read.ok) {
      const built = storeFromRows(deps, read.value);
      return built.ok ? ok({ kind: 'on', store: built.value }) : built;
    }
    lastCode = read.error.code;
  }
  deps.logger.error({ event: 'flowers.disabled', attempts, code: lastCode });
  return ok({ kind: 'off', attempts, code: lastCode });
}
