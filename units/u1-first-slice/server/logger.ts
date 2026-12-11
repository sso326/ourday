/**
 * Minimal structured logger shape (Fastify's pino logger fits it).
 * Log fields never include cookies, secrets, raw client addresses, nicknames or
 * query strings (monitoring-design.md).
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

/** Error class name and SQLSTATE only: never the message, which may echo input. */
export function errorFields(error: unknown): { errorName: string; errorCode?: string } {
  const name = error instanceof Error ? error.name : typeof error;
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? { errorName: name, errorCode: code } : { errorName: name };
}
