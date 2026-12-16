/** A ServerLogger that keeps every line, so tests can check events and what was (not) logged. */
import type { ServerLogger } from '../../server/logger';

export interface LogLine {
  readonly level: 'info' | 'warn' | 'error';
  readonly obj: Record<string, unknown>;
  readonly msg: string | undefined;
}

export interface CapturingLogger extends ServerLogger {
  readonly lines: LogLine[];
  events(): string[];
  /** Lines with this event name. */
  find(event: string): LogLine[];
  /** Every line as one JSON text, to check that something never reached the log. */
  text(): string;
}

export function createCapturingLogger(): CapturingLogger {
  const lines: LogLine[] = [];
  const push = (level: LogLine['level']) => (obj: object, msg?: string) => {
    lines.push({ level, obj: { ...(obj as Record<string, unknown>) }, msg });
  };
  return {
    lines,
    info: push('info'),
    warn: push('warn'),
    error: push('error'),
    events: () => lines.map((l) => String(l.obj.event ?? '')),
    find: (event) => lines.filter((l) => l.obj.event === event),
    text: () => JSON.stringify(lines),
  };
}
