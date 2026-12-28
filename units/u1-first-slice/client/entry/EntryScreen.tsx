/**
 * G1 entry in front of the arch (functional-spec W1, EntrySheet state machine).
 * Locked (no approved guest avatar) shows only "정원 준비 중이에요" (BR3.3).
 * Success is shown only after the server said so (BR7.4).
 * Two optional places for U2 pieces ([Q5] A): the privacy notice in the welcome
 * panel, before the name field (U2 BR1.3), and "코드로 이어 하기" under the enter
 * button (U2 W5). GuestApp hands them in; U1 never imports the U2 folder.
 */
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import type { AvatarSlot, GuestProfile } from '@contracts/guest-identity';
import { checkNickname } from '../../domain/nickname';
import type { AvatarPreset } from '../../domain/avatar-options';
import type { Boot } from '../boot';
import { COPY, weddingDateLabel } from '../copy';
import { ArchEntryScene } from './ArchEntryScene';
import { AvatarCustomizeSheet, ChoiceAvatar, lookSummary } from './AvatarCustomizeSheet';
import { entryReducer, initialEntryState, isReady } from './entry-state';
import { newRegistrationKey, registerGuest, type RegisterResult } from './registration';

export interface EntryScreenProps {
  readonly boot: Boot;
  readonly onEntered: (guest: GuestProfile, adjustedSlots: readonly string[]) => void;
  /** Injected in tests; defaults to POST /api/guests. */
  readonly register?: (input: Parameters<typeof registerGuest>[0]) => Promise<RegisterResult>;
  /** How long the arch-passing scene plays before the garden opens. */
  readonly passingMs?: number;
  /** U2 privacy notice, shown in the welcome panel before the name field. */
  readonly privacyNotice?: ReactNode;
  /** U2 "코드로 이어 하기" link and its sheet, under the enter button. */
  readonly recoveryEntry?: ReactNode;
}

export function EntryScreen({
  boot,
  onEntered,
  register = registerGuest,
  passingMs = 700,
  privacyNotice,
  recoveryEntry,
}: EntryScreenProps) {
  const presets = boot.avatars.presets;
  const [state, dispatch] = useReducer(entryReducer, undefined, () =>
    initialEntryState(boot.avatars.locked, presets),
  );
  const [draft, setDraft] = useState<Readonly<Record<AvatarSlot, string>> | null>(null);
  const savedLooks = useRef(new Map<string, Readonly<Record<AvatarSlot, string>>>());
  const [composing, setComposing] = useState(false);
  const [nameTouched, setNameTouched] = useState(false);
  const choosePreset = (preset: AvatarPreset) => {
    const saved = savedLooks.current.get(preset.id);
    dispatch({ type: 'choosePreset', preset: saved ? { ...preset, parts: saved } : preset });
  };
  const registrationKey = useRef<string | null>(null);
  const enterButton = useRef<HTMLButtonElement>(null);
  const presetRow = useRef<HTMLDivElement>(null);
  const focusEnterNext = useRef(false);
  const dateLine = weddingDateLabel(boot.gardenState?.weddingInfo.weddingDate);
  const venueName = boot.gardenState?.weddingInfo.venueName;
  const check = checkNickname(state.nickname);
  const nameIssue = !composing && (nameTouched || state.nickname.length > 0) && !check.ok
    ? (check.error.code === 'TOO_LONG' ? '이름은 8자 이하로 적어 주세요.' : check.error.code === 'BLANK' ? '공백이 아닌 이름을 적어 주세요.' : '이름은 두 글자 이상 적어 주세요.')
    : null;

  useEffect(() => {
    if (state.error?.kind === 'avatar') presetRow.current?.focus();
  }, [state.error]);

  useEffect(() => {
    if (focusEnterNext.current) {
      focusEnterNext.current = false;
      enterButton.current?.focus();
    }
  });

  useEffect(() => {
    if (state.phase !== 'passing' || !state.entered) return;
    const { guest, adjustedSlots } = state.entered;
    const timer = setTimeout(() => onEntered(guest, adjustedSlots), passingMs);
    return () => clearTimeout(timer);
  }, [state.phase, state.entered, onEntered, passingMs]);

  async function submit() {
    if (composing || !isReady(state) || !state.presetId || !state.parts) return;
    dispatch({ type: 'submit' });
    // One key per entry attempt; the same key is re-sent until it succeeds (BR4.3).
    registrationKey.current ??= newRegistrationKey();
    const result = await register({
      nickname: state.nickname,
      avatar: { presetId: state.presetId, parts: { ...state.parts } },
      registrationKey: registrationKey.current,
    });
    if (result.ok) {
      registrationKey.current = null;
      dispatch({ type: 'succeeded', guest: result.guest, adjustedSlots: result.adjustedSlots });
    } else {
      dispatch({ type: 'failed', code: result.code, suggestion: result.suggestion });
    }
  }

  const header = (
    <header className="od-welcome" data-testid="welcome-panel">
      {dateLine && (
        <p className="od-welcome-date">
          {dateLine} · {COPY.gardenName}
        </p>
      )}
      <h1 className="od-welcome-title">
        <span>{COPY.welcomeTitleLines[0]}</span> <span>{COPY.welcomeTitleLines[1]}</span>
      </h1>
      {venueName && <p className="od-welcome-venue">{venueName}</p>}
    </header>
  );

  if (state.phase === 'locked') {
    return (
      <div className="od-entry" data-testid="entry-screen">
        {header}
        <ArchEntryScene boot={boot} parts={null} passing={false} avatarLabel="" />
        {privacyNotice && <div className="od-entry-notice">{privacyNotice}</div>}
        <section className="od-entry-locked" role="status" data-testid="entry-locked">
          <p className="od-entry-locked-title">{COPY.preparing}</p>
          <p className="od-entry-locked-detail">{COPY.preparingDetail}</p>
        </section>
      </div>
    );
  }

  const submitting = state.phase === 'submitting';
  const passing = state.phase === 'passing';
  const preset = presets.find((p) => p.id === state.presetId);

  return (
    <div className="od-entry" data-testid="entry-screen">
      {header}
      <ArchEntryScene
        boot={boot}
        parts={state.parts}
        passing={passing}
        avatarLabel={state.parts ? lookSummary(state.parts) : ''}
      />
      {passing && (
        <p className="od-passing" role="status" data-testid="arch-passing">
          {COPY.passing}
        </p>
      )}

      {privacyNotice && <div className="od-entry-notice">{privacyNotice}</div>}
      <section className="od-entry-sheet" data-testid="entry-sheet" aria-label={COPY.enter}>
        <label className="od-field" htmlFor="od-nickname">
          <span className="od-field-label">{COPY.nameLabel}</span>
          <input
            id="od-nickname"
            className="od-input"
            data-testid="nickname-input"
            value={state.nickname}
            autoComplete="off"
            enterKeyHint="go"
            aria-describedby="od-nickname-hint"
            aria-invalid={Boolean(nameIssue) || state.error?.kind === 'name' || state.error?.kind === 'taken'}
            readOnly={submitting || passing}
            onBlur={() => setNameTouched(true)}
            onCompositionStart={() => setComposing(true)}
            onCompositionEnd={() => setComposing(false)}
            onChange={(event) => dispatch({ type: 'typeName', nickname: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229 && !composing) void submit();
            }}
          />
          <span id="od-nickname-hint" className="od-field-hint">
            {nameIssue ? <span className="od-field-error" role="status">{nameIssue}</span> : COPY.nameHint}
          </span>
        </label>

        {state.error && (
          <div className="od-entry-error" role="alert" data-testid="entry-error">
            <p>{state.error.text}</p>
            {state.error.kind === 'taken' && state.error.suggestion && (
              <button
                type="button"
                className="od-suggestion"
                data-testid="suggestion-button"
                onClick={() => {
                  if (state.error?.kind !== 'taken' || !state.error.suggestion) return;
                  focusEnterNext.current = true;
                  dispatch({ type: 'useSuggestion', suggestion: state.error.suggestion });
                }}
              >
                {state.error.suggestion}
              </button>
            )}
            {state.error.kind === 'general' && state.error.retry && (
              <button
                type="button"
                className="od-secondary-button"
                data-testid="retry-button"
                onClick={() => void submit()}
              >
                {COPY.retry}
              </button>
            )}
          </div>
        )}

        <button
          ref={enterButton}
          type="button"
          className="od-primary-button"
          data-testid="enter-button"
          disabled={!isReady(state) || composing || submitting || passing}
          aria-busy={submitting}
          onClick={() => void submit()}
        >
          {submitting ? COPY.entering : COPY.enter}
        </button>
        <div className="od-entry-look-heading"><span>내 모습 고르기</span><span>선택</span></div>
        <div
          ref={presetRow}
          role="radiogroup"
          aria-label={COPY.presetGroup}
          className="od-preset-row"
          tabIndex={-1}
          data-testid="preset-row"
          onKeyDown={(event) => {
            const delta = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : 0;
            if (!delta && event.key !== 'Home' && event.key !== 'End') return;
            if (submitting || passing || !presets.length) return;
            event.preventDefault();
            const index = presets.findIndex(p => p.id === state.presetId);
            const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? presets.length - 1 : (index + delta + presets.length) % presets.length;
            const next = presets[nextIndex];
            if (next) { choosePreset(next); presetRow.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[nextIndex]?.focus(); }
          }}
        >
          {presets.map((p: AvatarPreset) => {
            const selected = p.id === state.presetId;
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                aria-label={p.labelKo}
                className={`od-preset${selected ? ' od-preset--selected' : ''}`}
                data-testid={`preset-${p.id}`}
                disabled={submitting || passing}
                onClick={() => choosePreset(p)}
              >
                <span className="od-preset-art"><ChoiceAvatar parts={p.parts} approved={new Set(boot.avatars.approvedAssetIds)} /></span>
                <span className="od-preset-label">
                  {p.labelKo.includes('은발') ? '은발 커트' : p.labelKo.split(' · ')[0]}
                </span>
                {selected && <span className="od-preset-mark">{COPY.selectedMark}</span>}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="od-link-button"
          data-testid="customize-button"
          disabled={submitting || passing}
          onClick={() => state.parts && setDraft({ ...state.parts })}
        >
          {COPY.customize}
        </button>

        {!passing && recoveryEntry}
      </section>

      {draft && preset && (
        <AvatarCustomizeSheet
          availability={boot.avatars}
          parts={draft}
          onChange={(slot, value) => setDraft(current => current ? { ...current, [slot]: value } : null)}
          onReset={() => setDraft({ ...preset.parts })}
          onClose={() => setDraft(null)}
          onApply={() => {
            savedLooks.current.set(preset.id, draft);
            dispatch({ type: 'choosePreset', preset: { ...preset, parts: draft } });
            setDraft(null);
          }}
        />
      )}
    </div>
  );
}
