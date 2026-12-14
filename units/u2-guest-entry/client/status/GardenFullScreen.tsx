/**
 * G7 "지금은 정원이 가득 찼어요" (W7, BR6.3): over the arch scene, the seconds left
 * count down from 30 every second and at 0 it tries again by itself. It does not
 * block anything else: the wedding info stays one press away, and the rest of the
 * page (naming, choosing a look) stays usable.
 */
import { useEffect, useState } from 'react';
import type { GardenState } from '@contracts/garden-state';
import { COPY } from '../copy';
import { pickWeddingInfo, WeddingInfoSheetButton } from '../info/WeddingInfoSheet';
import type { U2ClientDeps } from '../u2-context';

/** BR6.3 (Proposed): retry every 30 s. */
export const GARDEN_FULL_RETRY_SECONDS = 30;

export interface GardenFullScreenProps {
  readonly gardenState: GardenState | null;
  readonly onRetry: () => void;
}

export function createGardenFullScreen(deps: U2ClientDeps) {
  return function GardenFullScreen({ gardenState, onRetry }: GardenFullScreenProps) {
    const [seconds, setSeconds] = useState(GARDEN_FULL_RETRY_SECONDS);

    useEffect(() => {
      const timer = setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
      return () => clearInterval(timer);
    }, []);

    useEffect(() => {
      if (seconds === 0) onRetry();
    }, [seconds]);

    return (
      <section className="od-entry-sheet od-garden-full" role="status" data-testid="garden-full">
        <p className="od-entry-locked-title">{COPY.gardenFullTitle}</p>
        <p>{COPY.gardenFullDetail}</p>
        <p data-testid="garden-full-seconds">{COPY.gardenFullCountdown(seconds)}</p>
        <WeddingInfoSheetButton
          weddingInfo={pickWeddingInfo(gardenState?.weddingInfo, deps.localStorage)}
          label={COPY.showWeddingInfo}
          testId="garden-full-wedding-info"
        />
      </section>
    );
  };
}
