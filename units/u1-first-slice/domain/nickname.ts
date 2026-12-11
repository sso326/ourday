/**
 * Nickname rules BR2.1-BR2.4. Pure functions shared by the server (authoritative)
 * and the guest app (button hint only).
 */
import { err, ok, type Result } from '@contracts/common';

export const NICKNAME_MIN_GRAPHEMES = 2;
export const NICKNAME_MAX_GRAPHEMES = 8;
/** Inputs longer than this are refused before any clean-up (BR2.1). */
export const NICKNAME_RAW_MAX_CODE_UNITS = 64;
const SUGGESTION_MIN_NUMBER = 2;
const SUGGESTION_MAX_NUMBER = 999;

export type NicknameErrorCode = 'BLANK' | 'TOO_SHORT' | 'TOO_LONG';

const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });

/** Splits into screen characters: one emoji (even a ZWJ family) is one grapheme. */
export function graphemes(text: string): string[] {
  return Array.from(segmenter.segment(text), (s) => s.segment);
}

export function countGraphemes(text: string): number {
  return graphemes(text).length;
}

const ZWJ = '\u{200D}';
const EXTENDED_PICTOGRAPHIC = /\p{Extended_Pictographic}/u;
/** Emoji pieces a ZWJ may follow: pictographs, skin-tone modifiers, VS16 and the keycap mark. */
const EMOJI_PART = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\u{FE0F}\u{20E3}]/u;
const CONTROL_OR_FORMAT = /[\p{Cc}\p{Cf}]/u;
const TAG_CHARACTER = /[\u{E0020}-\u{E007F}]/u;
/** Letters that render as nothing: Hangul fillers (U+115F, U+1160, U+3164, U+FFA0) and the braille blank (U+2800). */
const INVISIBLE_LETTERS = /[\u{115F}\u{1160}\u{3164}\u{FFA0}\u{2800}]/u;

/**
 * Removes control and invisible characters, but keeps the joiners, variation
 * selectors and tag characters that build a single emoji (BR2.1 step 2).
 */
function stripInvisible(text: string): string {
  const chars = Array.from(text);
  const kept: string[] = [];
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i] as string;
    if (ch === ZWJ) {
      const prev = kept[kept.length - 1] ?? '';
      const next = chars[i + 1] ?? '';
      if (EMOJI_PART.test(prev) && EXTENDED_PICTOGRAPHIC.test(next)) kept.push(ch);
      continue;
    }
    if (TAG_CHARACTER.test(ch)) {
      const prev = kept[kept.length - 1] ?? '';
      if (prev === '\u{1F3F4}' || TAG_CHARACTER.test(prev)) kept.push(ch);
      continue;
    }
    if (CONTROL_OR_FORMAT.test(ch) || INVISIBLE_LETTERS.test(ch)) continue;
    kept.push(ch);
  }
  return kept.join('');
}

/** BR2.1 steps 1-4 (NFC, invisible characters, inner whitespace, outer whitespace). */
export function cleanNickname(raw: string): string {
  const normalized = raw.normalize('NFC');
  const visible = stripInvisible(normalized);
  return visible.replace(/\s+/gu, ' ').trim().normalize('NFC');
}

/**
 * Unicode-aware, locale-independent case folding approximation:
 * upper then lower maps e.g. "ß" to "ss" and "Minji" to "minji" the same way on
 * every device (BR2.3).
 */
export function nicknameKey(nickname: string): string {
  return nickname.normalize('NFC').toUpperCase().toLowerCase().normalize('NFC');
}

export interface CheckedNickname {
  readonly nickname: string;
  readonly key: string;
}

/** BR2.1 and BR2.2. Non-string input counts as blank. */
export function checkNickname(raw: unknown): Result<CheckedNickname> {
  if (typeof raw !== 'string') return err('BLANK', 'nickname is missing');
  if (raw.length > NICKNAME_RAW_MAX_CODE_UNITS) {
    return err('TOO_LONG', `nickname input exceeds ${NICKNAME_RAW_MAX_CODE_UNITS} code units`);
  }
  const nickname = cleanNickname(raw);
  const length = countGraphemes(nickname);
  if (length === 0) return err('BLANK', 'nickname is blank');
  if (length < NICKNAME_MIN_GRAPHEMES)
    return err('TOO_SHORT', 'nickname is shorter than 2 graphemes');
  if (length > NICKNAME_MAX_GRAPHEMES)
    return err('TOO_LONG', 'nickname is longer than 8 graphemes');
  return ok({ nickname, key: nicknameKey(nickname) });
}

/**
 * BR2.4 candidates in order: nickname + 2 ... nickname + 999, cutting graphemes
 * off the end so each candidate stays within 8 graphemes.
 */
export function suggestionCandidates(nickname: string): string[] {
  const parts = graphemes(nickname);
  const candidates: string[] = [];
  const seen = new Set<string>();
  for (let n = SUGGESTION_MIN_NUMBER; n <= SUGGESTION_MAX_NUMBER; n += 1) {
    const digits = String(n);
    const keep = Math.min(parts.length, NICKNAME_MAX_GRAPHEMES - digits.length);
    const base = parts.slice(0, keep).join('').trimEnd();
    const candidate = base + digits;
    const length = countGraphemes(candidate);
    if (length < NICKNAME_MIN_GRAPHEMES || length > NICKNAME_MAX_GRAPHEMES) continue;
    if (seen.has(candidate)) continue;
    seen.add(candidate);
    candidates.push(candidate);
  }
  return candidates;
}
