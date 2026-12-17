/**
 * The guest Festival layer's order and pictures (rules.md BR2.1, BR2.2, BR2.4 to BR2.6):
 * - the layer shows only in festival mode (memory belongs to U7, normal is the usual garden);
 * - the welcome shows once per Festival (per modeChangedAt) on this screen, then the frame;
 * - the bloom scene (bud, half, full over about 2 s) plays only on a screen that watched
 *   the start, only when all three stages are approved, and never with reduced motion;
 *   otherwise the approved full bloom shows at once, and with no full bloom the usual
 *   plum tree (GAR-008) stays.
 */
import type { Mode } from '@contracts/common';
import { BLOOM_STEP_MS } from './festival-limits';

export const festivalVisible = (mode: Mode): boolean => mode === 'festival';

/** The welcome is due when this Festival (its modeChangedAt) was not welcomed on this screen. */
export function welcomeDue(modeChangedAt: string | null, lastWelcomed: string | null): boolean {
  return modeChangedAt === null ? lastWelcomed === null : modeChangedAt !== lastWelcomed;
}

export type BloomPlan =
  | { readonly kind: 'none' }
  | { readonly kind: 'full' }
  | { readonly kind: 'scene'; readonly stages: readonly [0, 1, 2]; readonly stepMs: number };

export interface BloomInput {
  /** Which of the three stage slots (bud, half, full) hold an approved picture. */
  readonly stagesApproved: readonly [boolean, boolean, boolean];
  readonly reducedMotion: boolean;
  /** This screen was there in normal mode and saw the Festival begin. */
  readonly watchedStart: boolean;
}

export function bloomPlan(input: BloomInput): BloomPlan {
  const [bud, half, full] = input.stagesApproved;
  if (!full) return { kind: 'none' };
  if (bud && half && input.watchedStart && !input.reducedMotion)
    return { kind: 'scene', stages: [0, 1, 2], stepMs: BLOOM_STEP_MS };
  return { kind: 'full' };
}
