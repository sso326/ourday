/**
 * What the venue screen shows (rules.md BR3.4; functional-spec "큰 화면" state chart):
 * - festival: the celebration frame;
 * - normal with no festivalEndedAt: "곧 두 사람의 매화가 핍니다" (before);
 * - normal with festivalEndedAt, or memory: "와 주셔서 고맙습니다" (thanks).
 * Always from the mode and festivalEndedAt of the moment, so a restart cancelled within a
 * minute after an earlier end goes back to thanks.
 */
import type { Mode } from '@contracts/common';

export const VENUE_VIEWS = ['locked', 'before', 'festival', 'thanks'] as const;
export type VenueView = (typeof VENUE_VIEWS)[number];

export function venueViewOf(
  mode: Mode,
  festivalEndedAt: string | null,
): Exclude<VenueView, 'locked'> {
  if (mode === 'festival') return 'festival';
  if (mode === 'memory') return 'thanks';
  return festivalEndedAt === null ? 'before' : 'thanks';
}
