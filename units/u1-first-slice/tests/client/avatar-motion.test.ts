import { describe, expect, it } from 'vitest';
import { avatarFrame, facingFor, walkingPose, coupleDanceFrame } from '../../client/avatar/motion';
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

describe('visible movement and wedding greeting', () => {
  it('shows all four walking frames across a single tile even at low frame rates', () => {
    expect([0,7,14,21,28].map(d => walkingPose('front', d, false).name))
      .toEqual(['pose-0-2','pose-0-3','pose-0-4','pose-0-5','pose-0-2']);
    expect(walkingPose('left', 7, false)).toMatchObject({ flipX:true, offsetY:-1 });
    expect(walkingPose('front', 0, true).name).not.toBe(walkingPose('front', 14, true).name);
    expect(walkingPose('front', 14, true).offsetY).toBe(0);
  });
});

describe('continuous wedding dance', () => {
  it('starts immediately, alternates steps and turns, and keeps dancing after a long stay', () => {
    for (const start of [0, 30000, 120000]) {
      const frames = Array.from({length: 14}, (_, i) => coupleDanceFrame(true, start + i * 300));
      expect(new Set(frames)).toEqual(new Set([1,2,3,4,5,6,7,8,9]));
    }
    expect(coupleDanceFrame(true, 0)).toBe(1);
    expect(coupleDanceFrame(false, 120000)).toBe(0);
  });
  it('keeps a still, joined-hands portrait in reduced motion', () => {
    expect([0, 300, 1200, 30000].map(t => coupleDanceFrame(true, t, true))).toEqual([1,1,1,1]);
    expect(coupleDanceFrame(false, 30000, true)).toBe(0);
  });
});
