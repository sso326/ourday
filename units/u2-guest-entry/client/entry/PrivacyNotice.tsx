/**
 * Privacy notice (BR1.3, BR1.4): what the garden keeps, the day it is all deleted,
 * and where to ask for deletion. The values come from GardenState.weddingInfo and
 * are never made up here.
 * - G1: shown open, in the welcome panel before the name field.
 * - G5 / G14: a "[보기]" row that opens the same three lines.
 */
import { useState } from 'react';
import type { GardenState, WeddingInfo } from '@contracts/garden-state';
import { COPY, dateLabel } from '../copy';

export interface PrivacyNoticeProps {
  readonly weddingInfo: WeddingInfo;
  /** true: closed until "[보기]" (G5, G14); false: always open (G1). */
  readonly collapsible?: boolean;
}

export function PrivacyNotice({ weddingInfo, collapsible = false }: PrivacyNoticeProps) {
  const [open, setOpen] = useState(!collapsible);
  const until = dateLabel(weddingInfo.retentionUntil);
  return (
    <section className="od-privacy" data-testid="privacy-notice" aria-label={COPY.privacyTitle}>
      <div className="od-privacy-head">
        <p className="od-privacy-title">{COPY.privacyTitle}</p>
        {collapsible && (
          <button
            type="button"
            className="od-link-button"
            data-testid="privacy-notice-toggle"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? COPY.privacyHide : COPY.privacyShow}
          </button>
        )}
      </div>
      {open && (
        <ul className="od-privacy-lines" data-testid="privacy-notice-details">
          <li>{COPY.privacyKept}</li>
          {until && <li>{COPY.privacyUntil(until)}</li>}
          <li>{COPY.privacyContact(weddingInfo.deletionContact)}</li>
        </ul>
      )}
    </section>
  );
}

/** The G1 slot piece (GuestApp hands it the garden state). */
export function EntryPrivacyNotice({ gardenState }: { readonly gardenState: GardenState }) {
  return <PrivacyNotice weddingInfo={gardenState.weddingInfo} />;
}
