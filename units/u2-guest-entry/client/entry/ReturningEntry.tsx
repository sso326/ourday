/**
 * G2 "다시 오셨네요" (BR1.1, BR1.4): a known guest sees the last look in the arch
 * and enters with one press; no nickname question, no privacy notice.
 * After a resume with a code (W5 step 6) the reloaded page lands here: the code
 * typed on this device is stored with its current code number.
 */
import { useEffect } from 'react';
import type { GardenState } from '@contracts/garden-state';
import type { GuestProfile } from '@contracts/guest-identity';
import type { ReactNode } from 'react';
import { COPY, shortDateLabel } from '../copy';
import { saveStoredCode, takePendingCode } from '../myinfo/stored-recovery-code';
import type { U2ClientDeps } from '../u2-context';

export interface ReturningEntryProps {
  readonly guest: GuestProfile;
  readonly gardenState: GardenState;
  /** The arch with the last look, drawn by the guest app. */
  readonly scene: ReactNode;
  readonly onEnter: () => void;
}

/** W5 step 6: keeps the code just used on this device, once the server names its number. */
export async function completePendingRecovery(deps: U2ClientDeps, guestId: string): Promise<void> {
  const code = takePendingCode(deps.sessionStorage);
  if (!code) return;
  const current = await deps.api.current();
  if (!current.ok || current.credentialId === null) return;
  saveStoredCode(deps.localStorage, {
    guestId,
    credentialId: current.credentialId,
    code,
    savedAt: new Date().toISOString(),
  });
}

export function createReturningEntry(deps: U2ClientDeps) {
  return function ReturningEntry({ guest, gardenState, scene, onEnter }: ReturningEntryProps) {
    useEffect(() => {
      deps.guests.set(guest);
      void completePendingRecovery(deps, guest.guestId);
    }, [guest]);
    const date = shortDateLabel(gardenState.weddingInfo.weddingDate);
    return (
      <div className="od-entry" data-testid="returning-entry">
        <header className="od-welcome" data-testid="returning-welcome">
          {date && (
            <p className="od-welcome-date">
              {date} · {COPY.gardenName}
            </p>
          )}
          <h1 className="od-welcome-title">{COPY.returningTitle(guest.nickname)}</h1>
          {gardenState.weddingInfo.venueName && <p className="od-welcome-venue">{gardenState.weddingInfo.venueName}</p>}
        </header>
        {scene}
        <section className="od-entry-sheet">
          <button
            type="button"
            className="od-primary-button"
            data-testid="returning-enter"
            onClick={onEnter}
          >
            {COPY.enterGarden}
          </button>
        </section>
      </div>
    );
  };
}
