/**
 * "모습 꾸미기" (garden-avatar.md §3, §5): one radio group per slot, applied at once,
 * a one-line text summary, "처음 모습으로" back to the chosen preset.
 * Only options the catalog approved are offered (FR13.1).
 */
import { useId, useRef, useState } from 'react';
import type { AvatarSlot } from '@contracts/guest-identity';
import type { AvatarAvailability } from '../../domain/avatar-catalog';
import { avatarLayers, optionLabel } from '../../domain/avatar-options';
import { COPY } from '../copy';
import { canCompose, FRAME_HEIGHT, FRAME_WIDTH, SHEET_HEIGHT, SHEET_WIDTH } from '../avatar/compose';
import { Sheet } from '../shell/Sheet';

type Tab = 'skin' | 'hair' | 'outfit' | 'accessory';

const TAB_SLOTS: Readonly<Record<Tab, readonly AvatarSlot[]>> = {
  skin: ['skinTone'],
  hair: ['hairStyle', 'hairColor'],
  outfit: ['outfit', 'outfitColor'],
  accessory: ['accessory'],
};

export function lookSummary(parts: Readonly<Record<AvatarSlot, string>>): string {
  const hair = `${optionLabel(parts.hairStyle)}·${optionLabel(parts.hairColor)}`;
  const outfit = `${optionLabel(parts.outfit)}·${optionLabel(parts.outfitColor)}`;
  return `${hair} / ${outfit} / ${optionLabel(parts.accessory)}`;
}

/** Crop the exact front idle frame of the approved layered sprite, without a canvas per choice. */
export function ChoiceAvatar({ parts, approved }: {
  parts: Readonly<Record<AvatarSlot, string>>;
  approved: ReadonlySet<string>;
}) {
  if (!canCompose(parts, approved)) return null;
  return (
    <span className="od-choice-avatar" aria-hidden="true"
      style={{ width: FRAME_WIDTH, height: FRAME_HEIGHT }}>
      {avatarLayers(parts).map((layer) => (
        <img key={layer.layer} src={`/${layer.path}`} alt="" width={SHEET_WIDTH} height={SHEET_HEIGHT} />
      ))}
    </span>
  );
}

export interface AvatarCustomizeSheetProps {
  readonly availability: AvatarAvailability;
  readonly parts: Readonly<Record<AvatarSlot, string>>;
  readonly onChange: (slot: AvatarSlot, value: string) => void;
  readonly onReset: () => void;
  readonly onClose: () => void;
  readonly onApply: () => void;
}

export function AvatarChoices({ availability, parts, onChange }: Pick<AvatarCustomizeSheetProps, 'availability' | 'parts' | 'onChange'>) {
  const [tab, setTab] = useState<Tab>('skin');
  const id = useId();
  const tabs = Object.keys(TAB_SLOTS) as Tab[];
  const tablist = useRef<HTMLDivElement>(null);
  const approved = new Set(availability.approvedAssetIds);
  return (
    <>
      <div className="od-look-current">
        <div className="od-look-current-avatar"><ChoiceAvatar parts={parts} approved={approved} /></div>
        <div><strong>내 모습</strong><p className="od-look-summary" aria-live="polite" data-testid="look-summary">{lookSummary(parts)}</p></div>
      </div>
      <div ref={tablist} role="tablist" className="od-tabs" aria-label={COPY.customizeTitle} onKeyDown={event => {
        const delta = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
        if (!delta && event.key !== 'Home' && event.key !== 'End') return;
        event.preventDefault();
        const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (tabs.indexOf(tab) + delta + tabs.length) % tabs.length;
        const next = tabs[nextIndex];
        if (next) { setTab(next); tablist.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]?.focus(); }
      }}>
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            id={id + "-tab-" + t}
            aria-controls={id + "-panel"}
            tabIndex={tab === t ? 0 : -1}
            className="od-tab"
            data-testid={`customize-tab-${t}`}
            onClick={() => setTab(t)}
          >
            {COPY.tabs[t]}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={id + "-panel"} aria-labelledby={id + "-tab-" + tab}>
      {TAB_SLOTS[tab].map((slot) => (
        <fieldset key={slot} className="od-option-group" data-testid={`option-group-${slot}`}>
          <legend>{COPY.slotLabels[slot]}</legend>
          {availability.options[slot].map((option) => (
            <label key={option.id} className="od-option" data-selected={parts[slot] === option.id}>
              <input
                type="radio"
                name={slot}
                value={option.id}
                checked={parts[slot] === option.id}
                data-testid={`option-${option.id}`}
                onChange={() => onChange(slot, option.id)}
              />
              <span className="od-option-art" data-testid={`option-preview-${option.id}`}>
                <ChoiceAvatar parts={{ ...parts, [slot]: option.id }} approved={approved} />
              </span>
              <span className="od-option-label">{option.labelKo}</span>
            </label>
          ))}
        </fieldset>
      ))}
      </div>
    </>
  );
}

export function AvatarCustomizeSheet({ availability, parts, onChange, onReset, onClose, onApply }: AvatarCustomizeSheetProps) {
  return (
    <Sheet title={COPY.customizeTitle} onClose={onClose} testId="customize-sheet"
      headerAction={<button type="button" className="od-link-button" data-testid="reset-look" onClick={onReset}>{COPY.resetLook}</button>}>
      <AvatarChoices availability={availability} parts={parts} onChange={onChange} />
      <div className="od-avatar-edit-actions">
        <button type="button" className="od-secondary-button" onClick={onClose}>취소</button>
        <button type="button" className="od-primary-button" data-testid="use-look" onClick={onApply}>{COPY.useLook}</button>
      </div>
    </Sheet>
  );
}
