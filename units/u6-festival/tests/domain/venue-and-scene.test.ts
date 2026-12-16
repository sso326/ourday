// BR3.4 (venue view) and BR2.1, BR2.2, BR2.5, BR2.6 (the guest Festival scene).
import { describe, expect, it } from 'vitest';
import { bloomPlan, festivalVisible, welcomeDue } from '../../domain/festival-scene';
import { venueViewOf } from '../../domain/venue-view';

describe('venueViewOf (BR3.4)', () => {
  it('festival shows the frame', () => {
    expect(venueViewOf('festival', null)).toBe('festival');
    expect(venueViewOf('festival', '2027-02-27T05:00:00.000Z')).toBe('festival');
  });

  it('normal before any end shows "곧 핍니다"; after an end shows "고맙습니다"', () => {
    expect(venueViewOf('normal', null)).toBe('before');
    expect(venueViewOf('normal', '2027-02-27T05:00:00.000Z')).toBe('thanks');
  });

  it('memory always shows "고맙습니다"', () => {
    expect(venueViewOf('memory', null)).toBe('thanks');
  });
});

describe('festival scene', () => {
  it('the layer shows in festival mode only (memory is U7)', () => {
    expect(festivalVisible('festival')).toBe(true);
    expect(festivalVisible('normal')).toBe(false);
    expect(festivalVisible('memory')).toBe(false);
  });

  it('the welcome is due once per Festival start on this screen', () => {
    expect(welcomeDue('2027-02-27T03:00:00.000Z', null)).toBe(true);
    expect(welcomeDue('2027-02-27T03:00:00.000Z', '2027-02-27T03:00:00.000Z')).toBe(false);
    expect(welcomeDue('2027-02-27T04:00:00.000Z', '2027-02-27T03:00:00.000Z')).toBe(true);
  });

  it('plays the bloom scene only with all stages approved, on a screen that watched the start', () => {
    const all = [true, true, true] as const;
    expect(bloomPlan({ stagesApproved: all, reducedMotion: false, watchedStart: true })).toEqual({
      kind: 'scene',
      stages: [0, 1, 2],
      stepMs: 700,
    });
    expect(bloomPlan({ stagesApproved: all, reducedMotion: false, watchedStart: false })).toEqual({
      kind: 'full',
    });
  });

  it('reduced motion shows the full bloom at once', () => {
    expect(
      bloomPlan({ stagesApproved: [true, true, true], reducedMotion: true, watchedStart: true }),
    ).toEqual({ kind: 'full' });
  });

  it('with one stage missing: no scene, the full bloom only; with no full bloom: the usual tree', () => {
    expect(
      bloomPlan({ stagesApproved: [false, true, true], reducedMotion: false, watchedStart: true }),
    ).toEqual({ kind: 'full' });
    expect(
      bloomPlan({ stagesApproved: [true, true, false], reducedMotion: false, watchedStart: true }),
    ).toEqual({ kind: 'none' });
  });
});
