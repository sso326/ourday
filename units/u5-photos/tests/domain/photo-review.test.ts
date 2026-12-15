// BR4.2 review transitions (plan Step 10).
import { describe, expect, it } from 'vitest';
import { decideReview, reviewFields, type PhotoStatus } from '../../domain/photo-review';

describe('decideReview', () => {
  const table: Array<[PhotoStatus, string, ReturnType<typeof decideReview>]> = [
    ['pending', 'approved', { kind: 'change', action: 'approve' }],
    ['pending', 'rejected', { kind: 'change', action: 'reject' }],
    ['approved', 'rejected', { kind: 'change', action: 'takeDown' }],
    ['rejected', 'approved', { kind: 'change', action: 'reapprove' }],
    ['approved', 'approved', { kind: 'same' }],
    ['rejected', 'rejected', { kind: 'same' }],
    ['approved', 'pending', { kind: 'refused' }],
    ['rejected', 'pending', { kind: 'refused' }],
    ['pending', 'pending', { kind: 'refused' }],
    ['pending', 'hidden', { kind: 'refused' }],
    ['approved', '', { kind: 'refused' }],
  ];
  it.each(table)('%s -> %s', (from, to, expected) => {
    expect(decideReview(from, to)).toEqual(expected);
  });

  it('the same action twice: the second is "same"', () => {
    expect(decideReview('pending', 'approved').kind).toBe('change');
    expect(decideReview('approved', 'approved').kind).toBe('same');
  });
});

describe('reviewFields', () => {
  const now = new Date('2027-01-05T03:00:00Z');
  it('sets approvedAt when approved and clears it when rejected', () => {
    expect(reviewFields('approved', 'admin-1', now)).toEqual({
      status: 'approved',
      approvedAt: now,
      reviewedAt: now,
      reviewedBy: 'admin-1',
    });
    expect(reviewFields('rejected', 'admin-2', now)).toEqual({
      status: 'rejected',
      approvedAt: null,
      reviewedAt: now,
      reviewedBy: 'admin-2',
    });
  });
});
