/**
 * What the mode tab calls, all through the C5 AdminApiClient (paths relative to
 * /admin/api; it sends the admin cookie, never throws, and tells the console when the
 * session ended):
 *
 *   GET  /summary            U3: mode, undoableUntil, guests in the garden
 *   GET  /festival/status    U6: readiness, venue link, festivalEndedAt, wedding date, server time
 *   POST /festival/start     U6: readiness check, then C2 changeMode(festival)
 *   POST /garden/mode {to}   U3: end the Festival (normal) or Memory Garden (memory)
 *   POST /garden/mode/undo   U3: undo within the minute
 */
import type { AdminApiClient } from '@contracts/admin-console-slots';
import type { Mode, Result } from '@contracts/common';
import type { FestivalReadiness } from '../../domain/readiness';

export interface ModeSummary {
  readonly mode: Mode;
  readonly photoUploadsOpen: boolean;
  readonly modeChangedAt: string | null;
  readonly undoableUntil: string | null;
  /** null when U1 could not count. */
  readonly guestsPresent: number | null;
}

export interface FestivalStatus {
  readonly readiness: FestivalReadiness;
  readonly venue: { readonly connected: boolean; readonly lastSeenAt: string | null };
  readonly festivalEndedAt: string | null;
  readonly weddingDate: string;
  readonly serverTime: string;
}

export interface FestivalAdminApi {
  summary(): Promise<Result<ModeSummary>>;
  status(): Promise<Result<FestivalStatus>>;
  start(): Promise<Result<unknown>>;
  changeMode(to: 'normal' | 'memory'): Promise<Result<unknown>>;
  undo(): Promise<Result<unknown>>;
}

export function createFestivalAdminApi(api: AdminApiClient): FestivalAdminApi {
  return {
    summary: () => api.request<ModeSummary>('GET', '/summary'),
    status: () => api.request<FestivalStatus>('GET', '/festival/status'),
    start: () => api.request('POST', '/festival/start'),
    changeMode: (to) => api.request('POST', '/garden/mode', { to }),
    undo: () => api.request('POST', '/garden/mode/undo'),
  };
}
