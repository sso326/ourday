/**
 * POST /api/guests (W1-6). The secret comes back only as an HttpOnly cookie; the
 * body has the profile and adjustedSlots. The registration key is made once per
 * entry attempt and re-sent unchanged until it succeeds (BR4.3).
 */
import { z } from 'zod';
import {
  guestProfileSchema,
  type AvatarConfig,
  type GuestProfile,
} from '@contracts/guest-identity';

export const REGISTER_URL = '/api/guests';

const successSchema = z.object({ guest: guestProfileSchema, adjustedSlots: z.array(z.string()) });
const failureSchema = z.object({
  error: z.object({ code: z.string(), retryable: z.boolean() }),
  suggestion: z.string().optional(),
});

export type RegisterResult =
  | { readonly ok: true; readonly guest: GuestProfile; readonly adjustedSlots: string[] }
  | { readonly ok: false; readonly code: string; readonly suggestion: string | null };

export type FetchLike = (
  url: string,
  init: RequestInit,
) => Promise<Pick<Response, 'status' | 'json'>>;

/** 24 random bytes (192 bits) as base64url: an unguessable per-attempt key. */
export function newRegistrationKey(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function registerGuest(
  input: { nickname: string; avatar: AvatarConfig; registrationKey: string },
  fetchImpl: FetchLike = (url, init) => fetch(url, init),
): Promise<RegisterResult> {
  let response: Pick<Response, 'status' | 'json'>;
  try {
    response = await fetchImpl(REGISTER_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(input),
    });
  } catch {
    return { ok: false, code: 'NO_RESPONSE', suggestion: null };
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, code: 'INTERNAL', suggestion: null };
  }
  if (response.status === 201) {
    const parsed = successSchema.safeParse(body);
    return parsed.success
      ? { ok: true, guest: parsed.data.guest, adjustedSlots: parsed.data.adjustedSlots }
      : { ok: false, code: 'INTERNAL', suggestion: null };
  }
  const failure = failureSchema.safeParse(body);
  return failure.success
    ? { ok: false, code: failure.data.error.code, suggestion: failure.data.suggestion ?? null }
    : { ok: false, code: 'INTERNAL', suggestion: null };
}
