/**
 * U2 HTTP actions (functional-spec "브라우저와 서버 사이 동작"):
 *   POST /api/recovery-code   new recovery code for the guest in the cookie -> { code, credentialId }
 *   GET  /api/recovery-code   the guest's live code number               -> { credentialId }
 *   POST /api/recovery        resume with a code (no cookie needed)      -> { guest } + guest cookie
 *
 * - All three refuse other sites (FORBIDDEN_ORIGIN, same rule as U1 registration).
 *   POSTs need an allowed Origin. Browsers send no Origin on a same-origin GET,
 *   so the GET is refused when it carries a foreign Origin or a cross-site
 *   Sec-Fetch-Site, and its answer holds only a code number.
 * - Every answer is `no-store`.
 * - The lock cookie (`ourday_lock`) is read and set only by POST /api/recovery
 *   (BR5.1): HttpOnly, Secure, SameSite=Lax, Path=/, no Domain, until the retention end.
 * - Codes, typed input, cookie values and lockKeys are never logged.
 */
import { randomBytes } from 'node:crypto';
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { AppError } from '@contracts/common';
import type { GardenStateReader } from '@contracts/garden-state';
import type { HttpRequest } from '@contracts/guest-identity';
import type { RecoveryService, ServerLogger } from '../recovery-service';

export const RECOVERY_CODE_PATH = '/api/recovery-code';
export const RESUME_PATH = '/api/recovery';
export const LOCK_COOKIE_NAME = 'ourday_lock';
/** C1's browser credential cookie (U1). U2 sets it on resume the same way U1 does. */
export const GUEST_COOKIE_NAME = 'ourday_guest';
const BODY_LIMIT = 1024;
const LOCK_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const STATUS_BY_CODE: Readonly<Record<string, number>> = {
  INVALID_REQUEST: 400,
  INVALID_CODE: 400,
  NO_CREDENTIAL: 401,
  CREDENTIAL_REVOKED: 401,
  CREDENTIAL_EXPIRED: 401,
  NOT_FOUND: 401,
  FORBIDDEN_ORIGIN: 403,
  LOCKED: 429,
  INTERNAL: 500,
};

const FORBIDDEN_ORIGIN: AppError = {
  code: 'FORBIDDEN_ORIGIN',
  retryable: false,
  message: 'request from another site',
};

export type OriginCheck = (origin: string | string[] | undefined) => boolean;

function normalizeOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** Origin must equal one ALLOWED_ORIGINS entry exactly; missing or "null" is refused. */
export function createOriginCheck(allowedOrigins: readonly string[]): OriginCheck {
  const allowed = new Set(
    allowedOrigins.map((o) => normalizeOrigin(o)).filter((o): o is string => o !== null),
  );
  return (origin) => {
    if (typeof origin !== 'string' || origin.length === 0 || origin === 'null') return false;
    return allowed.has(origin);
  };
}

/** Reads one cookie value from the Cookie header(s); undefined when absent or empty. */
export function readCookie(headers: HttpRequest['headers'], name: string): string | undefined {
  const raw = headers.cookie;
  const lines = Array.isArray(raw) ? raw : raw === undefined ? [] : [raw];
  for (const line of lines) {
    for (const part of line.split(';')) {
      const eq = part.indexOf('=');
      if (eq < 0) continue;
      if (part.slice(0, eq).trim() !== name) continue;
      const value = part.slice(eq + 1).trim();
      return value.length > 0 ? value : undefined;
    }
  }
  return undefined;
}

/** End of the retention day in Korea time: "2028-02-27" -> 2028-02-27T15:00:00Z; null if not a date. */
export function endOfKoreanDay(date: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  const midnightUtc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (new Date(midnightUtc).toISOString().slice(0, 10) !== date) return null;
  return new Date(midnightUtc + 15 * 60 * 60 * 1000);
}

export function guestCookie(secret: string, expiresAt: Date): string {
  return `${GUEST_COOKIE_NAME}=${secret}; Path=/; Expires=${expiresAt.toUTCString()}; HttpOnly; Secure; SameSite=Lax`;
}

export function lockCookie(token: string, expiresAt: Date | null): string {
  const expires = expiresAt ? `; Expires=${expiresAt.toUTCString()}` : '';
  return `${LOCK_COOKIE_NAME}=${token}; Path=/${expires}; HttpOnly; Secure; SameSite=Lax`;
}

function noStore(reply: FastifyReply): FastifyReply {
  return reply
    .header('cache-control', 'no-store')
    .header('x-content-type-options', 'nosniff')
    .header('referrer-policy', 'no-referrer');
}

function sendError(reply: FastifyReply, error: AppError, extra: object = {}): FastifyReply {
  return noStore(reply)
    .status(STATUS_BY_CODE[error.code] ?? 500)
    .send({ error, ...extra });
}

export interface RecoveryRoutesDeps {
  readonly service: RecoveryService;
  readonly isAllowedOrigin: OriginCheck;
  readonly gardenState: GardenStateReader;
  readonly logger: ServerLogger;
}

export async function registerRecoveryRoutes(
  app: FastifyInstance,
  deps: RecoveryRoutesDeps,
): Promise<void> {
  const postAllowed = (request: FastifyRequest) => deps.isAllowedOrigin(request.headers.origin);
  const getAllowed = (request: FastifyRequest) => {
    const origin = request.headers.origin;
    if (origin !== undefined && !deps.isAllowedOrigin(origin)) return false;
    const site = request.headers['sec-fetch-site'];
    return site === undefined || site === 'same-origin' || site === 'none';
  };

  async function lockExpiry(): Promise<Date | null> {
    const state = await deps.gardenState.getGardenState();
    return state.ok ? endOfKoreanDay(state.value.weddingInfo.retentionUntil) : null;
  }

  await app.register(async (scope) => {
    // Malformed bodies and wrong content types answer in the shared error shape.
    scope.setErrorHandler((error: FastifyError, _request, reply) => {
      const status = error.statusCode ?? 500;
      if (status >= 400 && status < 500) {
        return sendError(reply, {
          code: 'INVALID_REQUEST',
          retryable: false,
          message: 'malformed request',
        });
      }
      deps.logger.error({ event: 'http.unhandled_error', errorName: error.name }, 'unhandled');
      return sendError(reply, { code: 'INTERNAL', retryable: true, message: 'unexpected failure' });
    });

    scope.post(RECOVERY_CODE_PATH, { bodyLimit: BODY_LIMIT }, async (request, reply) => {
      if (!postAllowed(request)) return sendError(reply, FORBIDDEN_ORIGIN);
      // The body is ignored on purpose: the guest comes from the cookie only (BR3.5).
      const issued = await deps.service.issueCode({ headers: request.headers });
      if (!issued.ok) return sendError(reply, issued.error);
      return noStore(reply).status(200).send(issued.value);
    });

    scope.get(RECOVERY_CODE_PATH, async (request, reply) => {
      if (!getAllowed(request)) return sendError(reply, FORBIDDEN_ORIGIN);
      const current = await deps.service.currentCode({ headers: request.headers });
      if (!current.ok) return sendError(reply, current.error);
      return noStore(reply).status(200).send(current.value);
    });

    scope.post(RESUME_PATH, { bodyLimit: BODY_LIMIT }, async (request, reply) => {
      if (!postAllowed(request)) return sendError(reply, FORBIDDEN_ORIGIN);
      const cookies: string[] = [];
      let lockToken = readCookie(request.headers, LOCK_COOKIE_NAME);
      if (lockToken === undefined || !LOCK_TOKEN_PATTERN.test(lockToken)) {
        lockToken = randomBytes(32).toString('base64url');
        cookies.push(lockCookie(lockToken, await lockExpiry()));
      }
      const body = request.body as { code?: unknown } | null | undefined;
      const rawCode = typeof body === 'object' && body !== null ? body.code : undefined;
      const outcome = await deps.service.resume({ lockToken, rawCode });
      if (cookies.length > 0) reply.header('set-cookie', cookies);
      if (!outcome.ok) {
        if (outcome.retryAfterSeconds !== undefined)
          reply.header('retry-after', String(outcome.retryAfterSeconds));
        return sendError(
          reply,
          outcome.error,
          outcome.retryAfterSeconds === undefined
            ? {}
            : { retryAfterSeconds: outcome.retryAfterSeconds },
        );
      }
      // BR4.2, BR4.5: this device now carries the guest's new browser credential.
      cookies.push(guestCookie(outcome.secret, outcome.expiresAt));
      reply.header('set-cookie', cookies);
      return noStore(reply).status(200).send({ guest: outcome.guest });
    });
  });
}
