/**
 * A stand-in for the C5 AdminApiClient in mode tab tests (unit-test-instructions "흉내 내기
 * 기준"): routes answer what the test says and every call is recorded.
 */
import type { AdminApiClient, AdminHttpMethod } from '@contracts/admin-console-slots';
import type { Result } from '@contracts/common';
import type { FestivalStatus, ModeSummary } from '../../client/admin/festival-admin-api';
import { fail, ok } from './fake-api';

type Handler = (body: unknown) => Result<unknown> | Promise<Result<unknown>>;

export interface FakeAdminApi {
  readonly api: AdminApiClient;
  readonly calls: Array<{ route: string; body: unknown }>;
  on(method: AdminHttpMethod, path: string, handler: Handler): void;
  count(route: string): number;
}

export function createFakeAdminApi(): FakeAdminApi {
  const routes = new Map<string, Handler>();
  const calls: Array<{ route: string; body: unknown }> = [];
  return {
    calls,
    api: {
      async request<T>(method: AdminHttpMethod, path: string, body?: unknown) {
        calls.push({ route: `${method} ${path}`, body });
        const handler = routes.get(`${method} ${path}`);
        if (!handler) return fail('NOT_FOUND') as Result<T>;
        return (await handler(body)) as Result<T>;
      },
    },
    on: (method, path, handler) => void routes.set(`${method} ${path}`, handler),
    count: (route) => calls.filter((c) => c.route === route).length,
  };
}

export const summary = (overrides: Partial<ModeSummary> = {}): ModeSummary => ({
  mode: 'normal',
  photoUploadsOpen: true,
  modeChangedAt: null,
  undoableUntil: null,
  guestsPresent: 12,
  ...overrides,
});

export const status = (overrides: Partial<FestivalStatus> = {}): FestivalStatus => ({
  readiness: {
    environment: 'preview',
    requiredAssets: ['FES-001', 'FES-002', 'FES-003'],
    missingAssets: [],
    startAllowed: true,
    catalogReadFailed: false,
  },
  venue: { connected: true, lastSeenAt: '2027-02-27T02:59:50.000Z' },
  festivalEndedAt: null,
  weddingDate: '2027-02-27',
  serverTime: '2027-02-27T03:00:00.000Z',
  ...overrides,
});

/** Answers the two reads the mode tab makes (U3 summary, U6 status). */
export function serve(
  admin: FakeAdminApi,
  state: { summary: ModeSummary; status: FestivalStatus },
): void {
  admin.on('GET', '/summary', () => ok(state.summary));
  admin.on('GET', '/festival/status', () => ok(state.status));
}
