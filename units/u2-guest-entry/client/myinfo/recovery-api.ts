/**
 * Browser side of the three recovery actions. The guest is known from the
 * HttpOnly cookie, so nothing names a guest here. Answers are checked before
 * use; a network failure or an unexpected answer is `NETWORK`/`INTERNAL`.
 */
import { z } from 'zod';

export type IssueResult =
  | { readonly ok: true; readonly code: string; readonly credentialId: string }
  | { readonly ok: false; readonly error: string };
export type CurrentResult =
  | { readonly ok: true; readonly credentialId: string | null }
  | { readonly ok: false; readonly error: string };
export type ResumeResult =
  | { readonly ok: true; readonly guestId: string }
  | { readonly ok: false; readonly error: string; readonly retryAfterSeconds?: number };

export interface RecoveryApi {
  issue(): Promise<IssueResult>;
  current(): Promise<CurrentResult>;
  resume(code: string): Promise<ResumeResult>;
}

export const RECOVERY_CODE_URL = '/api/recovery-code';
export const RESUME_URL = '/api/recovery';

const errorSchema = z.object({
  error: z.object({ code: z.string() }),
  retryAfterSeconds: z.number().int().min(0).optional(),
});
const issueSchema = z.object({ code: z.string().min(1), credentialId: z.string().min(1) });
const currentSchema = z.object({ credentialId: z.string().min(1).nullable() });
const resumeSchema = z.object({ guest: z.object({ guestId: z.string().min(1) }) });

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

async function call(
  fetchImpl: Fetch,
  url: string,
  init: RequestInit,
): Promise<{ ok: boolean; body: unknown } | null> {
  try {
    const response = await fetchImpl(url, { credentials: 'same-origin', ...init });
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    return { ok: response.ok, body };
  } catch {
    return null;
  }
}

function failure(body: unknown): { ok: false; error: string; retryAfterSeconds?: number } {
  const parsed = errorSchema.safeParse(body);
  if (!parsed.success) return { ok: false, error: 'INTERNAL' };
  return parsed.data.retryAfterSeconds === undefined
    ? { ok: false, error: parsed.data.error.code }
    : {
        ok: false,
        error: parsed.data.error.code,
        retryAfterSeconds: parsed.data.retryAfterSeconds,
      };
}

export function createRecoveryApi(fetchImpl: Fetch = (input, init) => fetch(input, init)): RecoveryApi {
  const post = (url: string, body: unknown) =>
    call(fetchImpl, url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

  return {
    async issue() {
      const result = await post(RECOVERY_CODE_URL, {});
      if (!result) return { ok: false, error: 'NETWORK' };
      if (!result.ok) return failure(result.body);
      const parsed = issueSchema.safeParse(result.body);
      return parsed.success
        ? { ok: true, code: parsed.data.code, credentialId: parsed.data.credentialId }
        : { ok: false, error: 'INTERNAL' };
    },
    async current() {
      const result = await call(fetchImpl, RECOVERY_CODE_URL, { method: 'GET' });
      if (!result) return { ok: false, error: 'NETWORK' };
      if (!result.ok) return failure(result.body);
      const parsed = currentSchema.safeParse(result.body);
      return parsed.success
        ? { ok: true, credentialId: parsed.data.credentialId }
        : { ok: false, error: 'INTERNAL' };
    },
    async resume(code) {
      const result = await post(RESUME_URL, { code });
      if (!result) return { ok: false, error: 'NETWORK' };
      if (!result.ok) return failure(result.body);
      const parsed = resumeSchema.safeParse(result.body);
      return parsed.success
        ? { ok: true, guestId: parsed.data.guest.guestId }
        : { ok: false, error: 'INTERNAL' };
    },
  };
}
