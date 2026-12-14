/**
 * Wedding info (G5, BR2.1~BR2.5): date, venue, "청첩장 열기" (https only) and the
 * privacy notice row. Read only: there is no editing control anywhere (BR2.5).
 * - WeddingInfoDetails: the content, also used inside G8.
 * - createWeddingInfoSheet: the C4 sheet in the garden shell.
 * - createEntryInvitationBar: "청첩장 보기" on G1/G2 (before the shell exists),
 *   which also keeps the device copy up to date (W1 step 5).
 */
import { useEffect, useState } from 'react';
import type { GardenState, WeddingInfo } from '@contracts/garden-state';
import type { SheetProps } from '@contracts/guest-app-slots';
import { COPY, fullDateLabel, isHttpsUrl } from '../copy';
import { PrivacyNotice } from '../entry/PrivacyNotice';
import { SheetFrame } from '../ui/SheetFrame';
import type { U2ClientDeps } from '../u2-context';
import { loadWeddingInfo, saveWeddingInfo } from './wedding-info-cache';

export interface WeddingInfoDetailsProps {
  readonly weddingInfo: WeddingInfo;
  /** Adds the "이 정원에 남는 것과 지우는 날 [보기]" row (BR1.4). */
  readonly showPrivacy?: boolean;
}

export function WeddingInfoDetails({ weddingInfo, showPrivacy = false }: WeddingInfoDetailsProps) {
  const date = fullDateLabel(weddingInfo.weddingDate);
  return (
    <div className="od-wedding-info" data-testid="wedding-info">
      {date && (
        <p className="od-wedding-date" data-testid="wedding-date">
          {date}
        </p>
      )}
      {weddingInfo.venueName && (
        <p className="od-wedding-venue" data-testid="wedding-venue">
          {weddingInfo.venueName}
        </p>
      )}
      {/* BR2.3: anything but an https address is treated as a configuration error and hidden. */}
      {isHttpsUrl(weddingInfo.invitationUrl) && (
        <a
          className="od-primary-button"
          data-testid="invitation-link"
          href={weddingInfo.invitationUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {COPY.openInvitation}
        </a>
      )}
      {showPrivacy && <PrivacyNotice weddingInfo={weddingInfo} collapsible />}
    </div>
  );
}

/** The page's wedding info, else the device copy (BR2.1). */
export function pickWeddingInfo(
  fromPage: WeddingInfo | null | undefined,
  storage: Storage | null,
): WeddingInfo | null {
  return fromPage ?? loadWeddingInfo(storage);
}

/** C4 sheet: the shell passes the current garden state. */
export function createWeddingInfoSheet(deps: U2ClientDeps) {
  return function WeddingInfoSheet({ gardenState }: SheetProps) {
    useEffect(() => saveWeddingInfo(gardenState.weddingInfo, deps.localStorage), [gardenState]);
    return <WeddingInfoDetails weddingInfo={gardenState.weddingInfo} showPrivacy />;
  };
}

/** A "예식 정보 보기" / "청첩장 보기" button with its own sheet (G1, G2, G6, G7). */
export function WeddingInfoSheetButton({
  weddingInfo,
  label,
  testId,
  className = 'od-secondary-button',
}: {
  readonly weddingInfo: WeddingInfo | null;
  readonly label: string;
  readonly testId: string;
  readonly className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} data-testid={testId} onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && (
        <SheetFrame title={COPY.weddingInfoTitle} onClose={() => setOpen(false)}>
          {weddingInfo ? <WeddingInfoDetails weddingInfo={weddingInfo} showPrivacy /> : null}
        </SheetFrame>
      )}
    </>
  );
}

/** G1/G2 top bar piece. */
export function createEntryInvitationBar(deps: U2ClientDeps) {
  return function EntryInvitationBar({ gardenState }: { readonly gardenState: GardenState | null }) {
    useEffect(() => {
      if (gardenState) saveWeddingInfo(gardenState.weddingInfo, deps.localStorage);
    }, [gardenState]);
    return (
      <div className="od-top-buttons" data-testid="entry-top-bar">
        <WeddingInfoSheetButton
          weddingInfo={pickWeddingInfo(gardenState?.weddingInfo, deps.localStorage)}
          label={COPY.invitationButton}
          testId="invitation-button"
          className="od-pill-button"
        />
      </div>
    );
  };
}
