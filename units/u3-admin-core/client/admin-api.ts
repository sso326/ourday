/**
 * How the admin bundle calls the admin APIs (all under /admin/api, BR1.9).
 * JSON in and out, the admin cookie travels by itself (same origin, Path=/admin),
 * and nothing here throws: a network failure is `{ code: 'NETWORK', retryable: true }`.
 * A NOT_ADMIN or SESSION_EXPIRED answer also tells the shell (C5 AdminApiClient).
 *
 * This file also compiles without the DOM library (it uses fetch only), because
 * a node test renders the login screen that imports its types.
 */
import { ADMIN_API_PREFIX } from '@contracts/admin-access';
import type {
  AdminApiClient,
  AdminHttpMethod,
  AdminSessionEndReason,
} from '@contracts/admin-console-slots';
import type { AppError, Mode, Result } from '@contracts/common';

export interface AdminIdentity {
  readonly adminId: string;
  readonly displayName: string;
}

export interface AdminSummary {
  readonly mode: Mode;
  readonly photoUploadsOpen: boolean;
  readonly modeChangedAt: string | null;
  readonly undoableUntil: string | null;
  /** null when the server could not count. */
  readonly guestsPresent: number | null;
}

export interface RecordCountColumn {
  readonly id: string;
  readonly label: string;
}

export interface GuestRow {
  readonly guestId: string;
  readonly nickname: string;
  readonly createdAt: string;
  /** Column id -> count, or null when that column is unknown ("?"). */
  readonly counts: Readonly<Record<string, number | null>>;
}

export interface GuestList {
  readonly columns: readonly RecordCountColumn[];
  readonly guests: readonly GuestRow[];
  readonly partial: boolean;
}

export interface DeletionRecordView {
  readonly deletionId: string;
  readonly scope: 'one' | 'all';
  readonly subjectGuestId: string | null;
  readonly requestedOn: string | null;
  readonly startedAt: string;
  readonly completedAt: string | null;
  readonly stepsDone: readonly string[];
  /** Known steps that were not registered and did not run (BR4.2). */
  readonly stepsSkipped: readonly string[];
  readonly failedStep: string | null;
  readonly overSevenDays: boolean;
}

export interface DeletionDone {
  readonly deletionId: string;
  readonly stepsDone: readonly string[];
  /** Known steps that were not registered and did not run (BR4.2). */
  readonly stepsSkipped: readonly string[];
}

/** The skipped step ids of an answer, or [] when it has none (never throws). */
export function stepsSkippedOf(value: { readonly stepsSkipped?: unknown }): readonly string[] {
  return Array.isArray(value.stepsSkipped)
    ? value.stepsSkipped.filter((id): id is string => typeof id === 'string')
    : [];
}

/** Typed helpers over any AdminApiClient (a tab piece gets only the client). */
export const adminRequests = {
  listGuests: (client: AdminApiClient) => client.request<GuestList>('GET', '/guests'),
  deleteGuest: (client: AdminApiClient, guestId: string, requestedOn: string | null) =>
    client.request<DeletionDone>('POST', '/deletions', { guestId, requestedOn }),
  listDeletions: (client: AdminApiClient) =>
    client.request<{ records: DeletionRecordView[] }>('GET', '/deletions'),
};

export interface AdminConsoleApi extends AdminApiClient {
  login(loginId: string, password: string): Promise<Result<AdminIdentity>>;
  logout(): Promise<Result<null>>;
  me(): Promise<Result<AdminIdentity>>;
  summary(): Promise<Result<AdminSummary>>;
  listGuests(): Promise<Result<GuestList>>;
  deleteGuest(guestId: string, requestedOn: string | null): Promise<Result<DeletionDone>>;
  listDeletions(): Promise<Result<{ records: DeletionRecordView[] }>>;
  /** Who hears about NOT_ADMIN / SESSION_EXPIRED answers (the app shell). */
  setSessionEndedHandler(handler: ((reason: AdminSessionEndReason) => void) | null): void;
}

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

const networkError = (): Result<never> => ({
  ok: false,
  error: { code: 'NETWORK', retryable: true, message: 'network failure' },
});

function isAppError(value: unknown): value is AppError {
  const e = value as Partial<AppError> | null;
  return (
    typeof e === 'object' &&
    e !== null &&
    typeof e.code === 'string' &&
    typeof e.retryable === 'boolean'
  );
}

function toResult<T>(body: unknown): Result<T> {
  const b = body as { ok?: unknown; value?: unknown; error?: unknown } | null;
  if (b && b.ok === true && 'value' in b) return { ok: true, value: b.value as T };
  if (b && b.ok === false && isAppError(b.error)) return { ok: false, error: b.error };
  return { ok: false, error: { code: 'INTERNAL', retryable: true, message: 'unexpected answer' } };
}

export interface AdminConsoleApiOptions {
  /** Defaults to the global fetch. */
  readonly fetch?: Fetch;
}

export function createAdminConsoleApi(options: AdminConsoleApiOptions = {}): AdminConsoleApi {
  const doFetch: Fetch = options.fetch ?? ((input, init) => fetch(input, init));
  let onSessionEnded: ((reason: AdminSessionEndReason) => void) | null = null;

  async function send<T>(
    method: AdminHttpMethod,
    path: string,
    body: unknown,
    notify: boolean,
  ): Promise<Result<T>> {
    let response: Response;
    try {
      response = await doFetch(`${ADMIN_API_PREFIX}${path}`, {
        method,
        credentials: 'same-origin',
        headers: method === 'POST' ? { 'content-type': 'application/json' } : {},
        ...(method === 'POST' ? { body: JSON.stringify(body ?? {}) } : {}),
      });
    } catch {
      return networkError();
    }
    let json: unknown;
    try {
      json = await response.json();
    } catch {
      return response.status === 404
        ? { ok: false, error: { code: 'NOT_FOUND', retryable: false, message: 'no such path' } }
        : networkError();
    }
    const result = toResult<T>(json);
    if (
      notify &&
      !result.ok &&
      (result.error.code === 'NOT_ADMIN' || result.error.code === 'SESSION_EXPIRED')
    ) {
      onSessionEnded?.(result.error.code);
    }
    return result;
  }

  const request = <T>(method: AdminHttpMethod, path: string, body?: unknown) =>
    send<T>(method, path, body, true);

  const api: AdminConsoleApi = {
    request,
    // A refused login is not "the session ended"; the login screen handles it.
    login: (loginId, password) =>
      send<AdminIdentity>('POST', '/login', { loginId, password }, false),
    logout: () => send<null>('POST', '/logout', {}, false),
    // The first check on open decides between console and login by itself.
    me: () => send<AdminIdentity>('GET', '/me', undefined, false),
    summary: () => request<AdminSummary>('GET', '/summary'),
    listGuests: () => adminRequests.listGuests(api),
    deleteGuest: (guestId, requestedOn) => adminRequests.deleteGuest(api, guestId, requestedOn),
    listDeletions: () => adminRequests.listDeletions(api),
    setSessionEndedHandler(handler) {
      onSessionEnded = handler;
    },
  };
  return api;
}
