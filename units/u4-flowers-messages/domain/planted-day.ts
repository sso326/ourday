/**
 * "D-n에 심음" on the flower card (BR7.3), counted in Korea dates (UTC+9, no daylight
 * saving) against the wedding day 2027-02-27.
 */
export const WEDDING_DATE = '2027-02-27';

const KOREA_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Days since 1970-01-01 of the Korea date the instant falls on. */
function koreaDayNumber(instant: Date): number {
  return Math.floor((instant.getTime() + KOREA_OFFSET_MS) / DAY_MS);
}

function dateDayNumber(date: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / DAY_MS;
}

/** Days from the wedding to the planting day: negative before, 0 on the day. */
export function daysFromWedding(
  plantedAt: Date,
  weddingDate: string = WEDDING_DATE,
): number | null {
  const wedding = dateDayNumber(weddingDate);
  if (wedding === null || Number.isNaN(plantedAt.getTime())) return null;
  return koreaDayNumber(plantedAt) - wedding;
}

/** "D-n에 심음", "D-day에 심음" or "D+n에 심음"; empty when the time cannot be read. */
export function plantedDayLabel(plantedAtIso: string, weddingDate: string = WEDDING_DATE): string {
  const days = daysFromWedding(new Date(plantedAtIso), weddingDate);
  if (days === null) return '';
  if (days === 0) return 'D-day에 심음';
  return days < 0 ? `D${days}에 심음` : `D+${days}에 심음`;
}
