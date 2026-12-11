/**
 * EntrySheet state machine (functional-spec "입장 시트"):
 * Locked | Default -> Ready -> Submitting -> Passing | Error | Conflict.
 * The name check here is a hint only; the server checks again (W1-5).
 */
import type { AvatarSlot, GuestProfile } from '@contracts/guest-identity';
import { checkNickname } from '../../domain/nickname';
import type { AvatarPreset } from '../../domain/avatar-options';
import { errorView, type EntryErrorView } from '../copy';

export type EntryPhase = 'locked' | 'editing' | 'submitting' | 'passing';

export interface EntryState {
  readonly phase: EntryPhase;
  readonly presetId: string | null;
  readonly parts: Readonly<Record<AvatarSlot, string>> | null;
  readonly nickname: string;
  readonly error: EntryErrorView | null;
  readonly entered: {
    readonly guest: GuestProfile;
    readonly adjustedSlots: readonly string[];
  } | null;
}

export type EntryAction =
  | { type: 'choosePreset'; preset: AvatarPreset }
  | { type: 'setPart'; slot: AvatarSlot; value: string }
  | { type: 'resetParts'; preset: AvatarPreset }
  | { type: 'typeName'; nickname: string }
  | { type: 'submit' }
  | { type: 'succeeded'; guest: GuestProfile; adjustedSlots: readonly string[] }
  | { type: 'failed'; code: string; suggestion: string | null }
  | { type: 'useSuggestion'; suggestion: string };

export function initialEntryState(locked: boolean, presets: readonly AvatarPreset[]): EntryState {
  const first = presets[0];
  return {
    phase: locked || !first ? 'locked' : 'editing',
    presetId: first?.id ?? null,
    parts: first ? { ...first.parts } : null,
    nickname: '',
    error: null,
    entered: null,
  };
}

/** "Ready": a preset is chosen and the trimmed name is 2-8 graphemes. */
export function isReady(state: EntryState): boolean {
  return state.phase === 'editing' && state.presetId !== null && checkNickname(state.nickname).ok;
}

export function entryReducer(state: EntryState, action: EntryAction): EntryState {
  switch (action.type) {
    case 'choosePreset':
      if (state.phase !== 'editing') return state;
      return {
        ...state,
        presetId: action.preset.id,
        parts: { ...action.preset.parts },
        error: state.error?.kind === 'avatar' ? null : state.error,
      };
    case 'setPart':
      if (state.phase !== 'editing' || !state.parts) return state;
      return { ...state, parts: { ...state.parts, [action.slot]: action.value } };
    case 'resetParts':
      if (state.phase !== 'editing') return state;
      return { ...state, parts: { ...action.preset.parts } };
    case 'typeName':
      if (state.phase !== 'editing') return state;
      // Error -> Ready / Conflict -> Ready when the input is fixed.
      return {
        ...state,
        nickname: action.nickname,
        error: state.error?.kind === 'name' || state.error?.kind === 'taken' ? null : state.error,
      };
    case 'useSuggestion':
      if (state.phase !== 'editing') return state;
      return { ...state, nickname: action.suggestion, error: null };
    case 'submit':
      return isReady(state) ? { ...state, phase: 'submitting', error: null } : state;
    case 'succeeded':
      return {
        ...state,
        phase: 'passing',
        entered: { guest: action.guest, adjustedSlots: action.adjustedSlots },
      };
    case 'failed': {
      const view = errorView(action.code, action.suggestion);
      // Inputs stay as they were (W1-9).
      return view.kind === 'locked'
        ? { ...state, phase: 'locked', error: null }
        : { ...state, phase: 'editing', error: view };
    }
  }
}
