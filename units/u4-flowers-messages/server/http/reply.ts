/**
 * Answer helpers shared by U4's guest and admin routes: every answer is the
 * Result shape, never cached, and never sniffed as HTML (message text is data).
 */
import type { FastifyError, FastifyInstance, FastifyReply } from 'fastify';
import type { AppError, Result } from '@contracts/common';
import { errorFields, type ServerLogger } from '../logger';

/** A message is at most 60 visible characters; 4 KB leaves room for long emoji and JSON escapes. */
export const U4_BODY_LIMIT = 4 * 1024;

const STATUS_BY_CODE: Readonly<Record<string, number>> = {
  INVALID_INPUT: 400,
  MESSAGE_BLANK: 400,
  MESSAGE_INVALID: 400,
  MESSAGE_TOO_LONG: 400,
  NO_CREDENTIAL: 401,
  CREDENTIAL_REVOKED: 401,
  CREDENTIAL_EXPIRED: 401,
  SESSION_EXPIRED: 401,
  NOT_ADMIN: 403,
  FORBIDDEN_ORIGIN: 403,
  SPOT_NOT_FOUND: 404,
  MESSAGE_NOT_FOUND: 404,
  NO_FLOWER: 404,
  SPOT_TAKEN: 409,
  MESSAGE_HIDDEN: 409,
  FLOWERS_FULL: 409,
  MODE_CLOSED: 409,
  TOO_MANY_WRITES: 429,
  INTERNAL: 500,
  /** The flower feature is off until the server starts again (BR1.6). */
  FLOWERS_UNAVAILABLE: 503,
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

/** Bodies that do not parse, are too big or have the wrong type answer INVALID_INPUT. */
export function setU4ErrorHandler(scope: FastifyInstance, logger: ServerLogger): void {
  scope.setErrorHandler((error: FastifyError, _request, reply) => {
    const status = error.statusCode ?? 500;
    if (status >= 400 && status < 500) {
      return sendError(reply, invalidInput('malformed request'), status === 413 ? 413 : 400);
    }
    logger.error({ event: 'http.unhandled_error', ...errorFields(error) }, 'unhandled U4 error');
    return sendError(reply, { code: 'INTERNAL', retryable: true, message: 'unexpected failure' });
  });
}
