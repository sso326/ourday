// rules.md BR4.1, BR4.5: the retention window from retentionUntil, server time only.
import { describe, expect, it } from 'vitest';
import {
  daysLeft,
  hasClosed,
  isPastDue,
  koreanDate,
  retentionWindow,
} from '../../domain/retention-window';

const window = (() => {
  const result = retentionWindow('2028-02-27');
  if (!result.ok) throw new Error('bad window');
  return result.value;
})();

describe('retentionWindow', () => {
  it('closes at the next Korea day 0:00, requests on that day and is due 7 days later', () => {
    expect(window).toEqual({
      retentionUntil: '2028-02-27',
      closesAt: '2028-02-27T15:00:00.000Z',
      requestedOn: '2028-02-28',
      dueOn: '2028-03-06',
    });
  });

  it('crosses month and year ends (2028 is a leap year)', () => {
    const leap = retentionWindow('2028-02-28');
    expect(leap.ok && leap.value.requestedOn).toBe('2028-02-29');
    const year = retentionWindow('2027-12-31');
    expect(year.ok && year.value).toMatchObject({
      closesAt: '2027-12-31T15:00:00.000Z',
      requestedOn: '2028-01-01',
      dueOn: '2028-01-08',
    });
  });

  it.each([['2028-02-30'], ['2028-2-27'], [''], [null], [20280227], ['2028-02-27T00:00']])(
    'is INVALID_INPUT for %j',
    (value) => {
      const result = retentionWindow(value);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe('INVALID_INPUT');
    },
  );
});

describe('hasClosed', () => {
  it('is false 1 ms before, true at the same instant and after (BR4.1)', () => {
    expect(hasClosed(window, new Date('2028-02-27T14:59:59.999Z'))).toBe(false);
    expect(hasClosed(window, new Date('2028-02-27T15:00:00.000Z'))).toBe(true);
    expect(hasClosed(window, new Date('2028-02-27T15:00:00.001Z'))).toBe(true);
  });
});

describe('isPastDue and daysLeft', () => {
  it('is not past due on dueOn (Korea), and is the next Korea day', () => {
    // 2028-03-06 23:59:59 KST
    expect(isPastDue(window, new Date('2028-03-06T14:59:59.999Z'))).toBe(false);
    // 2028-03-07 00:00 KST
    expect(isPastDue(window, new Date('2028-03-06T15:00:00.000Z'))).toBe(true);
  });

  it('counts Korea days to dueOn', () => {
    expect(daysLeft(window, new Date('2028-02-27T15:00:00.000Z'))).toBe(7);
    expect(daysLeft(window, new Date('2028-03-06T03:00:00.000Z'))).toBe(0);
    expect(daysLeft(window, new Date('2028-03-08T03:00:00.000Z'))).toBe(-2);
  });

  it('uses the Korea date, not the UTC date', () => {
    expect(koreanDate(new Date('2028-02-27T15:00:00.000Z'))).toBe('2028-02-28');
    expect(koreanDate(new Date('2028-02-27T14:59:59.999Z'))).toBe('2028-02-27');
  });
});
