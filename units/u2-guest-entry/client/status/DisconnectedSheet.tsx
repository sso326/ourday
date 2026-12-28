/**
 * G6 "연결이 끊겼어요" (BR7.3) and the reconnect status view over the garden:
 * the garden is dimmed and the sheet offers "지금 다시 연결하기" and the wedding
 * info; "다시 연결됐어요" shows for 3 s after reconnecting (BR7.4).
 * Words carry the state, never colour alone (AC3.3.3).
 */
import { useSyncExternalStore } from 'react';
import type { GardenState, WeddingInfo } from '@contracts/garden-state';
import { COPY } from '../copy';
import { pickWeddingInfo, WeddingInfoSheetButton } from '../info/WeddingInfoSheet';
import type { U2ClientDeps } from '../u2-context';
import type { ReconnectController } from './reconnect-controller';

export interface DisconnectedSheetProps {
  readonly weddingInfo: WeddingInfo | null;
  readonly onReconnectNow: () => void;
}

export function DisconnectedSheet({ weddingInfo, onReconnectNow }: DisconnectedSheetProps) {
  return (
    <section
      className="od-sheet od-disconnected"
      role="region"
      aria-live="polite"
      aria-labelledby="od-disconnected-title"
      data-testid="disconnected-sheet"
      style={{ position: 'fixed', left: 0, right: 0, bottom: 0 }}
    >
      <h2 id="od-disconnected-title" className="od-sheet-title">
        {COPY.disconnectedTitle}
      </h2>
      <p>{COPY.disconnectedDetail}</p>
      <p>{COPY.disconnectedFlowers}</p>
      <button
        type="button"
        className="od-primary-button"
        data-testid="reconnect-now"
        onClick={onReconnectNow}
      >
        {COPY.reconnectNow}
      </button>
      <WeddingInfoSheetButton
        weddingInfo={weddingInfo}
        label={COPY.showWeddingInfo}
        testId="disconnected-wedding-info"
      />
    </section>
  );
}

/** The status view handed to the garden screen with the controller. */
export function makeReconnectView(controller: ReconnectController, deps: U2ClientDeps) {
  return function ReconnectView({ gardenState }: { readonly gardenState: GardenState | null }) {
    const snapshot = useSyncExternalStore(
      controller.subscribe,
      controller.getSnapshot,
      controller.getSnapshot,
    );
    return (
      <>
        {snapshot.state === 'disconnected' && (
          <>
            <div
              className="od-u2-dim"
              aria-hidden="true"
              style={{
                position: 'fixed',
                inset: 0,
                background: 'var(--od-disconnect-scrim)',
                pointerEvents: 'none',
              }}
            />
            <DisconnectedSheet
              weddingInfo={pickWeddingInfo(gardenState?.weddingInfo, deps.localStorage)}
              onReconnectNow={() => controller.attemptNow()}
            />
          </>
        )}
        {snapshot.reconnectedNotice && (
          <p className="od-garden-notice" role="status" data-testid="reconnected-notice">
            {COPY.reconnected}
          </p>
        )}
      </>
    );
  };
}
