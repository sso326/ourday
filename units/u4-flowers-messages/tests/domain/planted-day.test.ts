// BR7.3: D-n against 2027-02-27 in Korea time.
import { describe, expect, it } from 'vitest';
import { daysFromWedding, plantedDayLabel } from '../../domain/planted-day';

describe('planted day label (BR7.3)', () => {
  it('says D-1 the day before, D-day on the day and D+1 the day after', () => {
    expect(plantedDayLabel('2027-02-26T03:00:00.000Z')).toBe('D-1에 심음');
    expect(plantedDayLabel('2027-02-27T03:00:00.000Z')).toBe('D-day에 심음');
    expect(plantedDayLabel('2027-02-28T03:00:00.000Z')).toBe('D+1에 심음');
    expect(plantedDayLabel('2027-01-05T03:00:00.000Z')).toBe('D-53에 심음');
  });

  it('switches at midnight Korea time (15:00 UTC), not UTC midnight', () => {
    expect(plantedDayLabel('2027-02-26T14:59:59.999Z')).toBe('D-1에 심음');
    expect(plantedDayLabel('2027-02-26T15:00:00.000Z')).toBe('D-day에 심음');
    expect(plantedDayLabel('2027-02-27T14:59:59.999Z')).toBe('D-day에 심음');
    expect(plantedDayLabel('2027-02-27T15:00:00.000Z')).toBe('D+1에 심음');
  });

  it('gives an empty label for a time it cannot read', () => {
    expect(plantedDayLabel('not a time')).toBe('');
    expect(daysFromWedding(new Date('2027-02-27T00:00:00Z'), 'bad')).toBeNull();
  });
});
