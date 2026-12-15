// BR2.3 five saved photos per guest per minute (plan Step 10).
import { describe, expect, it } from 'vitest';
import { createUploadLimit } from '../../domain/upload-limit';

describe('upload limit', () => {
  it('lets the 5th through, refuses the 6th, and allows again once the oldest is 60 s old', () => {
    const limit = createUploadLimit();
    for (let i = 0; i < 5; i += 1) {
      expect(limit.allows('g', i * 1_000)).toBe(true);
      limit.record('g', i * 1_000);
    }
    expect(limit.allows('g', 5_000)).toBe(false);
    expect(limit.allows('g', 59_999)).toBe(false);
    // The first save (t=0) leaves the window at 60 000.
    expect(limit.allows('g', 60_000)).toBe(true);
    expect(limit.count('g', 60_000)).toBe(4);
  });

  it('keeps each guest separately', () => {
    const limit = createUploadLimit();
    for (let i = 0; i < 5; i += 1) limit.record('a', 0);
    expect(limit.allows('a', 1)).toBe(false);
    expect(limit.allows('b', 1)).toBe(true);
  });

  it('only records saved photos: checking does not count', () => {
    const limit = createUploadLimit();
    for (let i = 0; i < 20; i += 1) expect(limit.allows('g', i)).toBe(true);
    expect(limit.count('g', 20)).toBe(0);
  });

  it('forget drops one guest, clear drops all', () => {
    const limit = createUploadLimit();
    for (let i = 0; i < 5; i += 1) {
      limit.record('a', 0);
      limit.record('b', 0);
    }
    limit.forget('a');
    expect(limit.allows('a', 1)).toBe(true);
    expect(limit.allows('b', 1)).toBe(false);
    limit.clear();
    expect(limit.allows('b', 1)).toBe(true);
  });
});
