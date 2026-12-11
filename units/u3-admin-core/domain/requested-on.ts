/**
 * "Deletion request received on" date (BR4.5, NFR7). Dates are Korea-time
 * calendar dates (Asia/Seoul, UTC+9 all year, no daylight saving).
 * - Empty (null, undefined, '') means "no request" (inappropriate nickname): null.
 * - Otherwise a real YYYY-MM-DD date, not after today in Korea.
 * - More than 7 days between it and today: delete anyway, but mark it.
 */
import { err, ok, type Result } from '@contracts/common';

export const DELETION_DEADLINE_DAYS = 7;
const KOREA_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Korea-time calendar date of an instant, as YYYY-MM-DD. */
export function koreanDate(instant: Date): string {
  return new Date(instant.getTime() + KOREA_OFFSET_MS).toISOString().slice(0, 10);
}

/** Days since 1970-01-01 for a real YYYY-MM-DD date, or null. */
function dayNumber(date: string): number | null {
  const match = DATE_PATTERN.exec(date);
  if (!match) return null;
  const utc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (new Date(utc).toISOString().slice(0, 10) !== date) return null;
  return utc / DAY_MS;
}

export function isCalendarDate(value: string): boolean {
  return dayNumber(value) !== null;
}

/** Whole days from `from` to `to` (both YYYY-MM-DD); null if either is not a date. */
export function daysBetween(from: string, to: string): number | null {
  const a = dayNumber(from);
  const b = dayNumber(to);
  return a === null || b === null ? null : b - a;
}

/** Checks the input. INVALID_INPUT for a non-date or a date after today (Korea time). */
export function parseRequestedOn(value: unknown, now: Date): Result<string | null> {
  if (value === null || value === undefined || value === '') return ok(null);
  if (typeof value !== 'string' || !isCalendarDate(value)) {
    return err('INVALID_INPUT', 'requestedOn must be a YYYY-MM-DD date or empty');
  }
  const ahead = daysBetween(koreanDate(now), value);
  if (ahead === null || ahead > 0) return err('INVALID_INPUT', 'requestedOn is after today');
  return ok(value);
}

/** True when today (Korea time) minus requestedOn is more than 7 days. */
export function isOverSevenDays(requestedOn: string | null, now: Date): boolean {
  if (requestedOn === null) return false;
  const days = daysBetween(requestedOn, koreanDate(now));
  return days !== null && days > DELETION_DEADLINE_DAYS;
}
