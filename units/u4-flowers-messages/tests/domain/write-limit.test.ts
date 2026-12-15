// BR3.3: 5 writes per 60 seconds.
import { describe, expect, it } from 'vitest';
import { canWrite, recentWrites, recordWrite, WRITE_LIMIT } from '../../domain/write-limit';

describe('write limit (BR3.3)', () => {
  it('lets the 5th write through and stops the 6th within 60 seconds', () => {
    let times: number[] = [];
    for (let i = 0; i < WRITE_LIMIT; i += 1) {
      expect(canWrite(times, 1_000 + i)).toBe(true);
      times = recordWrite(times, 1_000 + i);
    }
    expect(canWrite(times, 1_010)).toBe(false);
    expect(canWrite(times, 1_000 + 59_999)).toBe(false);
  });

  it('allows writing again once the oldest write is 60 seconds old', () => {
    const times = [0, 10_000, 20_000, 30_000, 40_000];
    expect(canWrite(times, 59_999)).toBe(false);
    expect(canWrite(times, 60_000)).toBe(true);
    expect(recordWrite(times, 60_000)).toEqual([10_000, 20_000, 30_000, 40_000, 60_000]);
  });

  it('drops times older than the window', () => {
    expect(recentWrites([0, 1, 61_000], 61_000)).toEqual([61_000]);
    expect(recentWrites([], 5)).toEqual([]);
  });
});
