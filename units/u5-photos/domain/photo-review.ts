/**
 * Photo review transitions (BR4.2):
 *   pending  -> approved (승인)     pending  -> rejected (거절)
 *   approved -> rejected (내리기)   rejected -> approved (다시 승인)
 * The same action on a photo already in that state changes nothing and succeeds.
 * Nothing goes back to pending; any other target is refused.
 */
export const PHOTO_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type PhotoStatus = (typeof PHOTO_STATUSES)[number];

export const REVIEW_TARGETS = ['approved', 'rejected'] as const;
export type ReviewTarget = (typeof REVIEW_TARGETS)[number];

export type ReviewAction = 'approve' | 'reject' | 'takeDown' | 'reapprove';

export type ReviewDecision =
  | { readonly kind: 'change'; readonly action: ReviewAction }
  | { readonly kind: 'same' }
  | { readonly kind: 'refused' };

export function isPhotoStatus(value: unknown): value is PhotoStatus {
  return typeof value === 'string' && (PHOTO_STATUSES as readonly string[]).includes(value);
}

export function isReviewTarget(value: unknown): value is ReviewTarget {
  return typeof value === 'string' && (REVIEW_TARGETS as readonly string[]).includes(value);
}

const ACTIONS: Readonly<Record<string, ReviewAction>> = {
  'pending>approved': 'approve',
  'pending>rejected': 'reject',
  'approved>rejected': 'takeDown',
  'rejected>approved': 'reapprove',
};

export function decideReview(from: PhotoStatus, to: string): ReviewDecision {
  if (!isReviewTarget(to)) return { kind: 'refused' };
  if (from === to) return { kind: 'same' };
  const action = ACTIONS[`${from}>${to}`];
  return action ? { kind: 'change', action } : { kind: 'refused' };
}

export interface ReviewFields {
  readonly status: ReviewTarget;
  /** The review time when approved; cleared when rejected. */
  readonly approvedAt: Date | null;
  readonly reviewedAt: Date;
  readonly reviewedBy: string;
}

/** The stored fields after a change to `to` by `adminId` at `now`. */
export function reviewFields(to: ReviewTarget, adminId: string, now: Date): ReviewFields {
  return {
    status: to,
    approvedAt: to === 'approved' ? now : null,
    reviewedAt: now,
    reviewedBy: adminId,
  };
}
