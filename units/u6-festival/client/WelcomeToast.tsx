/**
 * "지금 두 사람의 매화가 피었어요" once per Festival on this screen (BR2.2). It folds away
 * after 5 s (the layer's timer) or when tapped. FES-001 is the background when approved;
 * otherwise the Paper card.
 */
import { COPY } from './copy';

export interface WelcomeToastProps {
  readonly background?: string | undefined;
  readonly onClose: () => void;
}

export function WelcomeToast({ background, onClose }: WelcomeToastProps) {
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
      <span role="status">{COPY.guest.welcome}</span>
    </button>
  );
}
