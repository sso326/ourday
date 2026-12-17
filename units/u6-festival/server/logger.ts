/**
 * Structured logger shape (Fastify's pino logger fits it). Same shape as the other
 * Units', kept here so U6 never imports another Unit (team.md Way of Working). U6 log
 * lines carry an `event` name, ids and codes only: never a message text, a nickname, a
 * photo URL or a cookie (rules.md BR7.3, monitoring-design.md).
 *
 * The event names U6 writes (monitoring-design.md): festival.readiness, festival.start,
 * festival.frame_failed, festival.photos_unavailable, festival.venue_link.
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

/** Error class name and code only: never the error message, which may echo input. */
export function errorFields(error: unknown): { errorName: string; errorCode?: string } {
  const name = error instanceof Error ? error.name : typeof error;
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? { errorName: name, errorCode: code } : { errorName: name };
}
