/**
 * Answer helpers for U7's routes: every answer is the Result shape, never cached, never
 * sniffed. Same rules as U5's and U6's, kept inside U7 (team.md Way of Working).
 */
import type { FastifyError, FastifyInstance, FastifyReply } from 'fastify';
import type { AppError, Result } from '@contracts/common';
import { errorFields, type ServerLogger } from '../logger';

/** The only U7 bodies are empty ({} or nothing). */
export const U7_JSON_BODY_LIMIT = 256;

const STATUS_BY_CODE: Readonly<Record<string, number>> = {
  INVALID_INPUT: 400,
  SESSION_EXPIRED: 401,
  NOT_ADMIN: 403,
  FORBIDDEN_ORIGIN: 403,
  RETENTION_NOT_REACHED: 409,
  RETENTION_ENDED: 410,
  INTERNAL: 500,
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

export function sendResult<T>(reply: FastifyReply, result: Result<T>, status = 200): FastifyReply {
  if (!result.ok) return sendError(reply, result.error);
  return noStore(reply).status(status).send({ ok: true, value: result.value });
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

export const retentionEnded = (): AppError => ({
  code: 'RETENTION_ENDED',
  retryable: false,
  message: 'the garden records were kept until the promised day and are gone now',
});

export const retentionNotReached = (): AppError => ({
  code: 'RETENTION_NOT_REACHED',
  retryable: false,
  message: 'delete-all opens after the retention end',
});

export const windowUnavailable = (): AppError => ({
  code: 'INTERNAL',
  retryable: true,
  message: 'retention window unavailable',
});

/** A write body must be empty: nothing, null or {}. */
export function isEmptyBody(body: unknown): boolean {
  if (body === undefined || body === null) return true;
  return typeof body === 'object' && !Array.isArray(body) && Object.keys(body).length === 0;
}

/** Bodies that do not parse, are too big or have the wrong type answer INVALID_INPUT. */
export function setU7ErrorHandler(scope: FastifyInstance, logger: ServerLogger): void {
  scope.setErrorHandler((error: FastifyError, _request, reply) => {
    const status = error.statusCode ?? 500;
    if (status >= 400 && status < 500) {
      return sendError(reply, invalidInput('malformed request'), status === 413 ? 413 : 400);
    }
    logger.error({ event: 'http.unhandled_error', ...errorFields(error) }, 'unhandled U7 error');
    return sendError(reply, { code: 'INTERNAL', retryable: true, message: 'unexpected failure' });
  });
}
