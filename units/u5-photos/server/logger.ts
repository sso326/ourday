/**
 * Structured logger shape (Fastify's pino logger fits it). Same shape as U4's, kept here
 * so U5 never imports another Unit (team.md Way of Working). U5 log lines carry an
 * `event` name and ids only: never a nickname, a file name, a signed URL or photo
 * content (BR9.1, monitoring-design.md).
 *
 * The event names U5 writes (monitoring-design.md): photos.uploaded,
 * photos.upload_rejected, photos.busy, photos.store_failed, photos.orphan_file,
 * photos.reviewed, photos.uploads_toggled, photos.storage_unconfigured,
 * photos.read_timeout.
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
