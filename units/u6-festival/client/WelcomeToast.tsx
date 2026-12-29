/**
 * "지금 두 사람의 매화가 피었어요" once per Festival on this screen (BR2.2). It folds away
 * after 5 s (the layer's timer) or when tapped. FES-001 is the background when approved;
 * otherwise the Paper card.
 */
import { COPY } from './copy';

export interface WelcomeToastProps {
  readonly weddingDate?: string;
  readonly background?: string | undefined;
  readonly onClose: () => void;
}

export function WelcomeToast({ background, weddingDate, onClose }: WelcomeToastProps) {
  return (
    <button
      type="button"
      className="u6-welcome"
      data-testid="festival-welcome"
      data-art={background ? 'fes' : 'paper'}
      aria-label={`${COPY.guest.welcome}. ${COPY.guest.welcomeClose}`}
      style={background ? { backgroundImage: `url("${background}")` } : undefined}
      onClick={onClose}
    >
      <span className="u6-welcome-heading" role="status">
        {COPY.guest.welcome}
      </span>
      {weddingDate && (
        <span className="u6-welcome-date">진용 ♥ 소정 · {weddingDate.replaceAll('-', '.')}</span>
      )}
      <span className="u6-welcome-note">함께 피워 주신 사랑의 순간</span>
    </button>
  );
}
