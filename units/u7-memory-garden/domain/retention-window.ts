/**
 * The retention window (rules.md BR4.1, BR4.5; entities.md RetentionWindow).
 * Dates are Korea-time calendar dates (Asia/Seoul, UTC+9 all year, no daylight saving).
 * - retentionUntil (C2 WeddingInfo, 2028-02-27) is the last day records are kept.
 * - closesAt is the next Korea day's 0:00 (2028-02-27T15:00:00Z); that very instant counts as
 *   passed (BR4.1).
 * - requestedOn is that next day (2028-02-28): the date U7 passes to C7 (BR4.4).
 * - dueOn is requestedOn plus 7 days (2028-03-06): delete-all is overdue after it (BR4.5).
 * Pure functions: the clock is always passed in (server time only, BR4.1).
 */
import { err, ok, type Result } from '@contracts/common';

export const DELETION_DUE_DAYS = 7;
const KOREA_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface RetentionWindow {
  readonly retentionUntil: string;
  /** ISO instant of the next Korea day's 0:00. */
  readonly closesAt: string;
  readonly requestedOn: string;
  readonly dueOn: string;
}

/** Days since 1970-01-01 for a real YYYY-MM-DD date, or null. */
function dayNumber(date: string): number | null {
  const match = DATE_PATTERN.exec(date);
  if (!match) return null;
  const utc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (new Date(utc).toISOString().slice(0, 10) !== date) return null;
  return utc / DAY_MS;
}

const dateOf = (day: number): string => new Date(day * DAY_MS).toISOString().slice(0, 10);

/** Korea-time calendar date of an instant, as YYYY-MM-DD. */
export function koreanDate(instant: Date): string {
  return new Date(instant.getTime() + KOREA_OFFSET_MS).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (both real YYYY-MM-DD); null if either is not a date. */
export function daysBetween(from: string, to: string): number | null {
  const a = dayNumber(from);
  const b = dayNumber(to);
  return a === null || b === null ? null : b - a;
}

/** The window for a retentionUntil date. INVALID_INPUT when it is not a real date. */
export function retentionWindow(retentionUntil: unknown): Result<RetentionWindow> {
  if (typeof retentionUntil !== 'string') {
    return err('INVALID_INPUT', 'retentionUntil must be a YYYY-MM-DD date');
  }
  const day = dayNumber(retentionUntil);
  if (day === null) return err('INVALID_INPUT', 'retentionUntil must be a YYYY-MM-DD date');
  const next = day + 1;
  return ok({
    retentionUntil,
    closesAt: new Date(next * DAY_MS - KOREA_OFFSET_MS).toISOString(),
    requestedOn: dateOf(next),
    dueOn: dateOf(next + DELETION_DUE_DAYS),
  });
}

/** True from closesAt on (the same instant counts as passed, BR4.1). */
export function hasClosed(window: Pick<RetentionWindow, 'closesAt'>, now: Date): boolean {
  return now.getTime() >= Date.parse(window.closesAt);
}

/** True when today in Korea is after dueOn (BR4.5). */
export function isPastDue(window: Pick<RetentionWindow, 'dueOn'>, now: Date): boolean {
  const days = daysBetween(window.dueOn, koreanDate(now));
  return days !== null && days > 0;
}

/** Days from today (Korea) to dueOn; negative once it has passed. */
export function daysLeft(window: Pick<RetentionWindow, 'dueOn'>, now: Date): number {
  return daysBetween(koreanDate(now), window.dueOn) ?? 0;
}
