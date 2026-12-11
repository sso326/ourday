import { describe, expect, it } from 'vitest';
import { isOverSevenDays, koreanDate, parseRequestedOn } from '../../domain/requested-on';

// 2027-01-12 00:30 in Korea (still 2027-01-11 in UTC).
const NOW = new Date('2027-01-11T15:30:00.000Z');

describe('requested-on date (BR4.5)', () => {
  it('uses the Korea-time date for "today"', () => {
    expect(koreanDate(NOW)).toBe('2027-01-12');
    expect(koreanDate(new Date('2027-01-11T14:59:59.999Z'))).toBe('2027-01-11');
  });

  it('accepts an empty value as "no request"', () => {
    for (const empty of [null, undefined, '']) {
      expect(parseRequestedOn(empty, NOW)).toEqual({ ok: true, value: null });
    }
  });

  it('accepts today and refuses tomorrow (Korea time)', () => {
    expect(parseRequestedOn('2027-01-12', NOW)).toEqual({ ok: true, value: '2027-01-12' });
    expect(parseRequestedOn('2027-01-13', NOW)).toMatchObject({
      ok: false,
      error: { code: 'INVALID_INPUT' },
    });
  });

  it('refuses anything that is not a real YYYY-MM-DD date', () => {
    for (const bad of ['2027-1-5', '2027/01/05', '2027-02-30', 'yesterday', 20270105, {}]) {
      expect(parseRequestedOn(bad, NOW)).toMatchObject({
        ok: false,
        error: { code: 'INVALID_INPUT' },
      });
    }
  });

  it('7 days ago is on time; 8 days ago is over seven days; empty never is', () => {
    expect(isOverSevenDays('2027-01-05', NOW)).toBe(false);
    expect(isOverSevenDays('2027-01-04', NOW)).toBe(true);
    expect(isOverSevenDays('2027-01-12', NOW)).toBe(false);
    expect(isOverSevenDays(null, NOW)).toBe(false);
  });
});
