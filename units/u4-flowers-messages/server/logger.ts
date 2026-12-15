/**
 * Structured logger shape (Fastify's pino logger fits it). U4 log lines carry an
 * `event` name and ids only: never a message text, never a nickname, never a cookie
 * (infrastructure-design monitoring-design.md "Logs & Tracing").
 *
 * The event names U4 writes (monitoring-design.md): flowers.loaded,
 * flowers.spot_mismatch, flowers.load_retry, flowers.disabled, flowers.planted, flowers.spot_taken, flowers.full,
 * messages.rejected, messages.hidden, messages.shown, flowers.broadcast_failed,
 * flowers.store_failed.
 */
export interface ServerLogger {
  info(obj: object, msg?: string): void;
  warn(obj: object, msg?: string): void;
  error(obj: object, msg?: string): void;
}

export const silentLogger: ServerLogger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};

/** Error class name and SQLSTATE only: never the error message, which may echo input. */
export function errorFields(error: unknown): { errorName: string; errorCode?: string } {
  const name = error instanceof Error ? error.name : typeof error;
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? { errorName: name, errorCode: code } : { errorName: name };
}
