/**
 * "모습 꾸미기" (garden-avatar.md §3, §5): one radio group per slot, applied at once,
 * a one-line text summary, "처음 모습으로" back to the chosen preset.
 * Only options the catalog approved are offered (FR13.1).
 */
import { useState } from 'react';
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
}

export function AvatarChoices({ availability, parts, onChange }: Pick<AvatarCustomizeSheetProps, 'availability' | 'parts' | 'onChange'>) {
  const [tab, setTab] = useState<Tab>('skin');
  const approved = new Set(availability.approvedAssetIds);
  return (
    <>
      <div className="od-look-current">
        <div className="od-look-current-avatar"><ChoiceAvatar parts={parts} approved={approved} /></div>
        <div><strong>내 모습</strong><p className="od-look-summary" aria-live="polite" data-testid="look-summary">{lookSummary(parts)}</p></div>
      </div>
      <div role="tablist" className="od-tabs" aria-label={COPY.customizeTitle}>
        {(Object.keys(TAB_SLOTS) as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className="od-tab"
            data-testid={`customize-tab-${t}`}
            onClick={() => setTab(t)}
          >
            {COPY.tabs[t]}
          </button>
        ))}
      </div>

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

    </>
  );
}

export function AvatarCustomizeSheet({ availability, parts, onChange, onReset, onClose }: AvatarCustomizeSheetProps) {
  return (
    <Sheet title={COPY.customizeTitle} onClose={onClose} testId="customize-sheet"
      headerAction={<button type="button" className="od-link-button" data-testid="reset-look" onClick={onReset}>{COPY.resetLook}</button>}>
      <AvatarChoices availability={availability} parts={parts} onChange={onChange} />
      <button type="button" className="od-primary-button" data-testid="use-look" onClick={onClose}>
        {COPY.useLook}
      </button>
    </Sheet>
  );
}
