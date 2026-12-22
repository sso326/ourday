/**
 * Stand-ins for the 기록 보관 tab tests: a C5 AdminApiClient whose routes answer what the test
 * says (every call recorded), hand-driven timers, and a status builder.
 */
import type { AdminApiClient, AdminHttpMethod } from '@contracts/admin-console-slots';
import type { Result } from '@contracts/common';
import type { BulkDeletionStatus } from '../../../client/admin/retention-admin-api';
import type { TabTimers } from '../../../client/admin/timers';

type Handler = (body: unknown) => Result<unknown> | Promise<Result<unknown>>;

export const okOf = <T>(value: T): Result<T> => ({ ok: true, value });
export const failOf = (code: string, retryable = false): Result<never> => ({
  ok: false,
  error: { code, retryable, message: code },
});

export interface FakeAdminApi {
  readonly api: AdminApiClient;
  readonly calls: string[];
  on(method: AdminHttpMethod, path: string, handler: Handler): void;
  count(route: string): number;
}

export function createFakeAdminApi(): FakeAdminApi {
  const routes = new Map<string, Handler>();
  const calls: string[] = [];
  return {
    calls,
    api: {
      async request<T>(method: AdminHttpMethod, path: string, body?: unknown) {
        calls.push(`${method} ${path}`);
        const handler = routes.get(`${method} ${path}`);
        if (!handler) return failOf('NOT_FOUND') as Result<T>;
        return (await handler(body)) as Result<T>;
      },
    },
    on: (method, path, handler) => void routes.set(`${method} ${path}`, handler),
    count: (route) => calls.filter((c) => c === route).length,
  };
}

export interface FakeTimers extends TabTimers {
  readonly pending: () => Array<{ ms: number }>;
  /** Runs every pending timer whose delay is at most ms (one round). */
  run(ms: number): void;
}

export function createFakeTimers(): FakeTimers {
  let timers: Array<{ ms: number; fn: () => void; cancelled: boolean }> = [];
  return {
    schedule(fn, ms) {
      const timer = { ms, fn, cancelled: false };
      timers.push(timer);
      return () => {
        timer.cancelled = true;
      };
    },
    pending: () => timers.filter((t) => !t.cancelled).map((t) => ({ ms: t.ms })),
    run(ms) {
      const due = timers.filter((t) => !t.cancelled && t.ms <= ms);
      timers = timers.filter((t) => !t.cancelled && t.ms > ms);
      for (const timer of due) timer.fn();
    },
  };
}

export const statusOf = (over: Partial<BulkDeletionStatus> = {}): BulkDeletionStatus => ({
  phase: 'open',
  overdue: false,
  warning: false,
  closesAt: '2028-02-27T15:00:00.000Z',
  requestedOn: '2028-02-28',
  dueOn: '2028-03-06',
  today: '2028-02-28',
  daysLeft: 7,
  serverTime: '2028-02-28T01:00:00.000Z',
  deletionId: null,
  stepsDone: [],
  stepsSkipped: [],
  failedStep: null,
  completedAt: null,
  counts: { guests: 12, flowers: 9, photos: 30 },
  ...over,
});

/** Lets pending promises settle (fake API answers are async). */
export const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
};
