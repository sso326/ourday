/**
 * How the guest screen reads the celebration frame (GET /api/festival/frame). The guest
 * cookie travels by itself (same origin). Nothing here throws: a network failure, a
 * timeout or an answer that is not the Result shape is `NETWORK` (retryable).
 */
import type { Result } from '@contracts/common';
import type { FramePool } from '../domain/frame-round';

export interface FestivalApi {
  readFrame(): Promise<Result<FramePool>>;
}

export const GUEST_FRAME_URL = '/api/festival/frame';
const READ_TIMEOUT_MS = 10_000;

export const NETWORK: Result<never> = {
  ok: false,
  error: { code: 'NETWORK', retryable: true, message: 'network failure' },
};

export function isResult(value: unknown): value is Result<unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as { ok?: unknown; error?: { code?: unknown } };
  return v.ok === true || (v.ok === false && typeof v.error?.code === 'string');
}

/** One JSON request with a time limit; never throws. */
export async function requestJson<T>(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit = {},
): Promise<Result<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), READ_TIMEOUT_MS);
  try {
    const response = await fetchImpl(url, {
      credentials: 'same-origin',
      cache: 'no-store',
      ...init,
      signal: controller.signal,
    });
    const json: unknown = await response.json().catch(() => null);
    return isResult(json) ? (json as Result<T>) : NETWORK;
  } catch {
    return NETWORK;
  } finally {
    clearTimeout(timer);
  }
}

export function createFestivalApi(options: { fetchImpl?: typeof fetch } = {}): FestivalApi {
  const fetchImpl = options.fetchImpl ?? ((...args) => fetch(...args));
  return {
    readFrame: () => requestJson<FramePool>(fetchImpl, GUEST_FRAME_URL),
  };
}
