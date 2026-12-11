/**
 * Structured logger shape (Fastify's pino logger fits it). U3 log lines carry an
 * `event` name and ids only: never passwords, session secrets, cookie headers,
 * the login id typed on the login screen, or nicknames (BR1.10, BR4.6,
 * monitoring-design.md).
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
