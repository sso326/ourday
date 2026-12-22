/**
 * Structured logger shape (Fastify's pino logger fits it). Same shape as the other Units',
 * kept here so U7 never imports another Unit (team.md Way of Working). U7 log lines carry an
 * `event` name, ids, step ids, codes, counts and dates only: never a nickname, a message, a
 * photo URL, a list of guest ids or a cookie (rules.md BR5.2, monitoring-design.md).
 *
 * The event names U7 writes (monitoring-design.md): retention.window, retention.window_retry,
 * retention.window_unavailable, retention.delete_all.start, retention.delete_all.done,
 * retention.delete_all.failed, retention.delete_all.refused, retention.ended_request, plus
 * retention.delete_all.already_done and retention.counts_unavailable (added in code generation).
 * The per-step line is U3's `deletion.step_done` (code generation plan Step 14).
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
