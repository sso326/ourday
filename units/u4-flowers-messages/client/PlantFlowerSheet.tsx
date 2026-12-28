/**
 * PlantFlowerSheet (G9), two uses on one component:
 * - plant (sheet flower-plant, params { spotId }): flower preview, MessageField, "심기";
 * - edit (sheet flower-message): MessageField filled with my message, "저장".
 *
 * While sending the button says "심는 중" / "저장하는 중" and cannot be pressed.
 * Failures follow functional-spec W2 7 and W4 3: the spot and the written text stay;
 * SPOT_TAKEN closes the sheet back to the empty-spot marks and keeps the text.
 */
import { useEffect, useRef, useState } from 'react';
import type { SheetProps } from '@contracts/guest-app-slots';
import { FLOWER_STYLES, type FlowerStyle } from '@contracts/flower-style';
import { COPY, errorText } from './copy';
import { FlowerPicture } from './FlowerPicture';
import { useFlowerState, type FlowerStore } from './flower-store';
import { MessageField } from './MessageField';

/** Errors shown under the field with the sheet left open. */
const FLOWER_LABELS: Record<FlowerStyle, string> = {
  tulip: '분홍 튤립',
  daisy: '하얀 데이지',
  freesia: '노랑 프리지어',
  'tulip-ivory': '크림 튤립',
  'tulip-lavender': '보라 튤립',
  'daisy-pink': '분홍 데이지',
  'daisy-yellow': '노랑 데이지',
  'freesia-lavender': '보라 프리지어',
  'rose-pink': '분홍 장미',
  'rose-red': '빨간 장미',
  lavender: '라벤더',
  'hydrangea-blue': '하늘 수국',
  'tulip-peach': '살구 튤립',
  'tulip-red': '빨간 튤립',
  'daisy-lavender': '보라 데이지',
  'freesia-ivory': '크림 프리지어',
  'rose-ivory': '크림 장미',
  'hydrangea-pink': '분홍 수국',
};

const FIELD_ERRORS = new Set([
  'MESSAGE_BLANK',
  'MESSAGE_INVALID',
  'MESSAGE_TOO_LONG',
  'TOO_MANY_WRITES',
  'NO_FLOWER',
  'MESSAGE_HIDDEN',
  'FLOWERS_UNAVAILABLE',
]);

/** Errors the store already turned into a notice and a closed sheet. */
const SHEET_CLOSING_ERRORS = new Set(['SPOT_TAKEN', 'FLOWERS_FULL', 'MODE_CLOSED']);

export interface PlantFlowerSheetProps extends SheetProps {
  readonly store: FlowerStore;
  readonly mode: 'plant' | 'edit';
  /** INT-001 URL, or undefined when it is not approved. */
  readonly flowerUrl: string | undefined;
  readonly extended?: boolean;
  /** Opens my flower's card after an alreadyPlanted answer. */
  readonly showMyFlower: () => void;
}

export function PlantFlowerSheet(props: PlantFlowerSheetProps) {
  const { store, mode, close } = props;
  const state = useFlowerState(store);
  const spotId = typeof props.params?.spotId === 'string' ? props.params.spotId : null;
  const spot = spotId ? store.spotById(spotId) : undefined;
  const mine = store.myFlower();
  const [expandedFlowers, setExpandedFlowers] = useState(false);
  const [chosen, setChosen] = useState<FlowerStyle | undefined>(undefined);
  const selected = chosen ?? spot?.kind ?? 'tulip';
  const [text, setText] = useState(() =>
    mode === 'edit' ? (mine?.message?.text ?? '') : state.draft,
  );
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const finished = useRef(false);

  // The sheet goes away when its reason does: the spot was taken by someone else
  // (W7), the garden became Memory Garden (BR7.1), or there is no flower to edit.
  const lost =
    !state.writable ||
    (mode === 'plant' && (state.phase.kind !== 'sheet' || state.phase.spotId !== spotId)) ||
    (mode === 'edit' && !mine);
  useEffect(() => {
    if (lost && !sending) close();
  }, [lost, sending, close]);

  // Closing without planting returns to the empty-spot marks.
  useEffect(
    () => () => {
      if (mode === 'plant' && !finished.current) store.sheetClosed();
    },
    [mode, store],
  );

  function update(value: string) {
    setText(value);
    setError(null);
    if (mode === 'plant') store.setDraft(value);
  }

  async function submitPlant(target: string) {
    const result = await store.plant(target, text, chosen);
    setSending(false);
    if (result.ok) {
      finished.current = true;
      close();
      if (result.value.alreadyPlanted) props.showMyFlower();
      return;
    }
    const code = result.error.code;
    if (FIELD_ERRORS.has(code)) setError(errorText(code));
    else if (!SHEET_CLOSING_ERRORS.has(code)) setError(COPY.errors.FAILED);
  }

  async function submitEdit() {
    const result = await store.writeMessage(text);
    setSending(false);
    if (result.ok) {
      finished.current = true;
      close();
      return;
    }
    if (result.error.code !== 'MODE_CLOSED') setError(errorText(result.error.code));
  }

  function submit() {
    if (sending) return;
    if (mode === 'plant' && !spotId) return;
    setSending(true);
    setError(null);
    void (mode === 'plant' && spotId ? submitPlant(spotId) : submitEdit());
  }

  const label = mode === 'plant' ? COPY.plant : COPY.save;
  const busyLabel = mode === 'plant' ? COPY.planting : COPY.saving;

  return (
    <form
      className="u4-sheet"
      data-testid={mode === 'plant' ? 'plant-flower-sheet' : 'edit-message-sheet'}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {mode === 'plant' && (
        <div className="u4-sheet-head">
          <p className="u4-sheet-question">{COPY.plantQuestion}</p>
        </div>
      )}
      {mode === 'plant' && props.flowerUrl && (
        <fieldset className="u4-flower-picker" disabled={sending}>
          <legend>심을 꽃을 골라 주세요</legend>
          <div className="u4-flower-options">
            {FLOWER_STYLES.slice(0, props.extended && expandedFlowers ? undefined : 3).map((style) => (
              <label className="u4-flower-option" key={style}>
                <input
                  type="radio"
                  name="flowerStyle"
                  value={style}
                  checked={selected === style}
                  onChange={() => setChosen(style)}
                />
                <FlowerPicture url={props.flowerUrl!} frame={FLOWER_STYLES.indexOf(style)} />
                <span>{FLOWER_LABELS[style]}</span>
              </label>
            ))}
          </div>
          {props.extended && <button type="button" className="od-secondary-button u4-more-flowers" aria-expanded={expandedFlowers} onClick={() => setExpandedFlowers(value => !value)}>{expandedFlowers ? '추천 꽃만 보기' : '다른 꽃 보기 (18종)'}</button>}
          {!expandedFlowers && chosen && FLOWER_STYLES.indexOf(chosen) >= 3 && <p className="od-field-hint">선택한 꽃: {FLOWER_LABELS[chosen]}</p>}
        </fieldset>
      )}
      {mode === 'edit' && <p className="u4-sheet-question">{COPY.editMessage}</p>}
      <MessageField
        value={text}
        onChange={update}
        label={mode === 'plant' ? COPY.messageLabel : COPY.messageLabelEdit}
        error={error}
        disabled={sending}
        autoFocus={mode === 'edit'}
      />
      <button
        type="submit"
        className="od-primary-button"
        aria-disabled={sending || undefined}
        data-testid={mode === 'plant' ? 'plant-flower-submit' : 'edit-message-submit'}
      >
        {sending ? busyLabel : label}
      </button>
    </form>
  );
}
