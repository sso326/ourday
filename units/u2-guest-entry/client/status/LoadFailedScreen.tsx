/**
 * G8 "정원을 불러오지 못했어요" (W2, BR1.6, BR2.1). Plain HTML, no game view.
 * The wedding info comes from the page, else from the device copy; when neither
 * has it, that part stays empty (nothing is made up). "다시 시도" reloads the page.
 */
import type { WeddingInfo } from '@contracts/garden-state';
import { COPY } from '../copy';
import { pickWeddingInfo, WeddingInfoDetails } from '../info/WeddingInfoSheet';
import type { U2ClientDeps } from '../u2-context';

export interface LoadFailedScreenProps {
  readonly weddingInfo: WeddingInfo | null;
  readonly reload: () => void;
}

export function createLoadFailedScreen(deps: U2ClientDeps) {
  return function LoadFailedScreen({ weddingInfo, reload }: LoadFailedScreenProps) {
    const info = pickWeddingInfo(weddingInfo, deps.localStorage);
    return (
      <main className="od-entry od-load-failed" data-testid="load-failed">
        <section className="od-entry-sheet" role="alert">
          <h1 className="od-welcome-title">{COPY.loadFailedTitle}</h1>
          <p>{COPY.loadFailedDetail}</p>
          <button
            type="button"
            className="od-primary-button"
            data-testid="load-failed-retry"
            onClick={reload}
          >
            {COPY.retry}
          </button>
        </section>
        {info && (
          <section className="od-entry-sheet" aria-label={COPY.weddingInfoTitle}>
            <WeddingInfoDetails weddingInfo={info} />
          </section>
        )}
      </main>
    );
  };
}
