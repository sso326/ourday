import { describe, expect, it } from 'vitest';
import { avatarFrame, facingFor } from '../../client/avatar/motion';
describe('pixel avatar motion', () => {
  it('selects each authored direction, keeping the last direction on stop', () => {
    expect(facingFor(9, 1, 'front')).toBe('right');
    expect(facingFor(-9, 1, 'front')).toBe('left');
    expect(facingFor(1, -9, 'front')).toBe('back');
    expect(facingFor(1, 9, 'back')).toBe('front');
    expect(facingFor(0, 0, 'left')).toBe('left');
  });
  it('cycles all four walk frames and two idle frames; left mirrors right', () => {
    expect([0,150,300,450,600].map(t => avatarFrame('left', true, t, false).name))
      .toEqual(['pose-2-2','pose-2-3','pose-2-4','pose-2-5','pose-2-2']);
    expect(avatarFrame('left', true, 150, false).flipX).toBe(true);
    expect(avatarFrame('back', false, 500, false).name).toBe('pose-1-1');
    expect(avatarFrame('back', true, 500, true).name).toBe('pose-1-0');
  });
});
