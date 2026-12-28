import { describe, expect, it } from 'vitest';
import { gardenMoodAt } from '../../client/garden/garden-atmosphere';

describe('garden atmosphere in Korea time', () => {
  it.each([
    ['2027-02-26T20:59:00Z', 'evening'],
    ['2027-02-26T21:00:00Z', 'daylight'],
    ['2027-02-27T07:59:00Z', 'daylight'],
    ['2027-02-27T08:00:00Z', 'golden-hour'],
    ['2027-02-27T10:00:00Z', 'evening'],
  ])('%s is %s', (iso, mood) => {
    expect(gardenMoodAt(new Date(iso))).toBe(mood);
  });
});
