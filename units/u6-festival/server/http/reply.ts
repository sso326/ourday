/**
 * Answer helpers shared by U6's routes: every answer is the Result shape, never cached,
 * never sniffed. Same rules as U5's, kept inside U6.
 */
import type { FastifyError, FastifyInstance, FastifyReply } from 'fastify';
import type { AppError, Result } from '@contracts/common';
import { errorFields, type ServerLogger } from '../logger';

/** The only U6 bodies are empty ({} or nothing). */
export const U6_JSON_BODY_LIMIT = 256;

const STATUS_BY_CODE: Readonly<Record<string, number>> = {
  INVALID_INPUT: 400,
  NO_CREDENTIAL: 401,
  CREDENTIAL_REVOKED: 401,
  CREDENTIAL_EXPIRED: 401,
  SESSION_EXPIRED: 401,
  NOT_ADMIN: 403,
  FORBIDDEN_ORIGIN: 403,
  NOT_FOUND: 404,
  FESTIVAL_NOT_READY: 409,
  MODE_TRANSITION_NOT_ALLOWED: 409,
  INTERNAL: 500,
  PAGE_UNAVAILABLE: 503,
};

export function noStore(reply: FastifyReply): FastifyReply {
  return reply
    .header('cache-control', 'no-store')
    .header('x-content-type-options', 'nosniff')
    .header('referrer-policy', 'no-referrer');
}

export function sendError(reply: FastifyReply, error: AppError, status?: number): FastifyReply {
  return noStore(reply)
    .status(status ?? STATUS_BY_CODE[error.code] ?? 500)
    .send({ ok: false, error });
}

export function sendResult<T>(reply: FastifyReply, result: Result<T>): FastifyReply {
  if (!result.ok) return sendError(reply, result.error);
  return noStore(reply).status(200).send({ ok: true, value: result.value });
}

export const invalidInput = (message: string): AppError => ({
  code: 'INVALID_INPUT',
  retryable: false,
  message,
});

export const forbiddenOrigin = (): AppError => ({
  code: 'FORBIDDEN_ORIGIN',
  retryable: false,
  message: 'origin not allowed',
});

/** A write body must be empty: nothing, null or {} (the start and the heartbeat carry no input). */
export function isEmptyBody(body: unknown): boolean {
  if (body === undefined || body === null) return true;
  return typeof body === 'object' && !Array.isArray(body) && Object.keys(body).length === 0;
}

/** Bodies that do not parse, are too big or have the wrong type answer INVALID_INPUT. */
export function setU6ErrorHandler(scope: FastifyInstance, logger: ServerLogger): void {
  scope.setErrorHandler((error: FastifyError, _request, reply) => {
    const status = error.statusCode ?? 500;
    if (status >= 400 && status < 500) {
      return sendError(reply, invalidInput('malformed request'), status === 413 ? 413 : 400);
    }
    logger.error({ event: 'http.unhandled_error', ...errorFields(error) }, 'unhandled U6 error');
    return sendError(reply, { code: 'INTERNAL', retryable: true, message: 'unexpected failure' });
  });
}
