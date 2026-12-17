/**
 * The celebration frame (frontend-components CelebrationFrame, VenueOverlay; rules.md
 * BR1.5, BR1.7, BR1.9, BR3.3):
 * - a message shows its text and "- nickname", a photo its picture and "- nickname", all
 *   as plain text (React escapes it; never HTML);
 * - on a phone: "멈춤" / "다시 보기", the turn "3 / 24", swipe left and right;
 * - on the venue screen: no controls, big text;
 * - announced to screen readers once as "축하 액자", not at every turn;
 * - a photo that does not load is passed over without an error;
 * - backgrounds come from the approved FES-002 / FES-003 slots; with none it is the Paper card.
 */
import { useRef, type PointerEvent } from 'react';
import type { FrameItem } from '../domain/frame-round';
import { COPY } from './copy';

const SWIPE_PX = 40;

export interface CelebrationFrameProps {
  readonly variant: 'guest' | 'venue';
  readonly items: readonly FrameItem[];
  readonly index: number;
  readonly paused: boolean;
  /** 'none' with reduced motion: turns change without the slide. */
  readonly motion: 'turn' | 'none';
  /** Approved message card background URL, or undefined for the Paper card. */
  readonly messageBackground?: string | undefined;
  /** Approved photo frame URLs, used in turn; empty for the Paper card. */
  readonly photoFrames: readonly string[];
  readonly onPause?: () => void;
  readonly onResume?: () => void;
  readonly onNext?: () => void;
  readonly onPrevious?: () => void;
  readonly onPhotoError: (photoId: string) => void;
}

export function CelebrationFrame(props: CelebrationFrameProps) {
  const item = props.items[props.index];
  const swipeFrom = useRef<number | null>(null);
  if (!item) return null;
  const isGuest = props.variant === 'guest';
  const frameUrl =
    item.kind === 'photo' && props.photoFrames.length > 0
      ? props.photoFrames[props.index % props.photoFrames.length]
      : undefined;
  const frameKind = frameUrl?.includes('frame-b') ? 'b' : 'a';

  const onPointerDown = (event: PointerEvent) => {
    swipeFrom.current = event.clientX;
  };
  const onPointerUp = (event: PointerEvent) => {
    const from = swipeFrom.current;
    swipeFrom.current = null;
    if (from === null) return;
    const dx = event.clientX - from;
    if (dx <= -SWIPE_PX) props.onNext?.();
    else if (dx >= SWIPE_PX) props.onPrevious?.();
  };

  return (
    <section
      className={`u6-frame u6-frame-${props.variant}`}
      aria-label={COPY.guest.frameName}
      data-testid="celebration-frame"
      data-motion={props.motion}
      data-art={
        item.kind === 'message'
          ? props.messageBackground
            ? 'fes'
            : 'paper'
          : frameUrl
            ? 'fes'
            : 'paper'
      }
      {...(isGuest ? { onPointerDown, onPointerUp } : {})}
    >
      <div
        key={`${item.kind}-${item.kind === 'message' ? item.messageId : item.photoId}-${props.index}`}
        className={`u6-frame-card${props.motion === 'turn' ? ' u6-frame-turn' : ''}`}
        aria-live="off"
      >
        {item.kind === 'message' ? (
          <div
            className="u6-frame-message"
            style={
              props.messageBackground
                ? { backgroundImage: `url("${props.messageBackground}")` }
                : undefined
            }
          >
            <p className="u6-frame-text" data-testid="frame-message">
              {item.text}
            </p>
            <p className="u6-frame-author">{COPY.guest.author(item.nickname)}</p>
          </div>
        ) : (
          <figure
            className={`u6-frame-photo${frameUrl ? ` u6-frame-photo-${frameKind}` : ''}`}
            data-testid="frame-photo"
          >
            <img
              className="u6-frame-image"
              src={item.url}
              alt={COPY.guest.photoAlt(item.nickname)}
              referrerPolicy="no-referrer"
              onError={() => props.onPhotoError(item.photoId)}
            />
            {frameUrl && <img className="u6-frame-mat" src={frameUrl} alt="" aria-hidden="true" />}
            <figcaption className="u6-frame-author">{COPY.guest.author(item.nickname)}</figcaption>
          </figure>
        )}
      </div>
      {isGuest && (
        <div className="u6-frame-controls">
          <button
            type="button"
            className="u6-frame-pause"
            data-testid="frame-pause"
            onClick={props.paused ? props.onResume : props.onPause}
          >
            {props.paused ? COPY.guest.resume : COPY.guest.pause}
          </button>
          <span className="u6-frame-position" data-testid="frame-position">
            {COPY.guest.position(props.index + 1, props.items.length)}
          </span>
        </div>
      )}
    </section>
  );
}
