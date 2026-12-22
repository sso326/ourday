/**
 * The Memory Garden banner (rules.md BR3.1, BR3.2; frontend-components.md MemoryBanner):
 * "함께 가꾼 정원이 남아 있어요" in a full-width band at the top. The MEM-001 ornament
 * fills the band behind the text, only when an approved picture is given; the text stands
 * alone otherwise. A screen reader
 * reads it once (role="status"). It never moves.
 */
import { COPY } from './copy';

export interface MemoryBannerProps {
  /** URL of the approved ornament, or undefined. */
  readonly ornamentUrl?: string | undefined;
}

export function MemoryBanner({ ornamentUrl }: MemoryBannerProps) {
  const decorated = ornamentUrl !== undefined;
  return (
    <div
      className={decorated ? 'u7-banner u7-banner-decorated' : 'u7-banner'}
      role="status"
      data-testid="memory-banner"
    >
      {decorated && <img className="u7-banner-art" src={ornamentUrl} alt="" aria-hidden="true" />}
      <p className="u7-banner-text">{COPY.guest.banner}</p>
    </div>
  );
}
