/**
 * A fake admin server for screen tests: the real createAdminConsoleApi over a
 * fetch that answers from per-route handlers and records every call.
 */
import type { Result } from '@contracts/common';
import {
  createAdminConsoleApi,
  type AdminConsoleApi,
  type GuestList,
  type GuestRow,
} from '../../client/admin-api';

export type Answer = Result<unknown> | 'network' | Promise<Result<unknown> | 'network'>;
export type Handler = (body: unknown) => Answer;

export interface FakeServer {
  readonly api: AdminConsoleApi;
  readonly calls: Array<{ method: string; path: string; body: unknown }>;
  on(method: 'GET' | 'POST', path: string, handler: Handler): void;
  count(method: 'GET' | 'POST', path: string): number;
}

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = (code: string, retryable = false): Result<never> => ({
  ok: false,
  error: { code, retryable, message: `test ${code}` },
});

export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

export function createFakeServer(): FakeServer {
  const handlers = new Map<string, Handler>();
  const calls: FakeServer['calls'] = [];
  const fakeFetch = async (input: string, init: RequestInit): Promise<Response> => {
    const method = init.method ?? 'GET';
    const path = input.replace(/^\/admin\/api/, '');
    const body = typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
    calls.push({ method, path, body });
    const handler = handlers.get(`${method} ${path}`);
    if (!handler)
      return {
        status: 404,
        json: async () => ({
          ok: false,
          error: { code: 'NOT_FOUND', retryable: false, message: '' },
        }),
      } as Response;
    const answer = await handler(body);
    if (answer === 'network') throw new TypeError('Failed to fetch');
    return { status: answer.ok ? 200 : 400, json: async () => answer } as Response;
  };
  return {
    api: createAdminConsoleApi({ fetch: fakeFetch }),
    calls,
    on: (method, path, handler) => handlers.set(`${method} ${path}`, handler),
    count: (method, path) => calls.filter((c) => c.method === method && c.path === path).length,
  };
}

export const guestRow = (
  guestId: string,
  nickname: string,
  counts: Record<string, number | null> = {},
): GuestRow => ({
  guestId,
  nickname,
  createdAt: '2027-01-05T03:00:00.000Z',
  counts,
});

export const guestList = (guests: GuestRow[], partial = false): GuestList => ({
  columns: [
    { id: 'flowers', label: '꽃' },
    { id: 'photos', label: '사진' },
  ],
  guests,
  partial,
});

export const ADMIN = { adminId: 'admin-1', displayName: '신부' };
export const SUMMARY = {
  mode: 'normal' as const,
  photoUploadsOpen: false,
  modeChangedAt: '2027-01-05T03:00:00.000Z',
  undoableUntil: null,
  guestsPresent: 3,
};
