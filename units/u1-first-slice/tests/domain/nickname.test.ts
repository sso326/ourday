import { describe, expect, it } from 'vitest';
import {
  checkNickname,
  cleanNickname,
  countGraphemes,
  nicknameKey,
  suggestionCandidates,
} from '../../domain/nickname';

const codeOf = (raw: unknown) => {
  const r = checkNickname(raw);
  return r.ok ? 'OK' : r.error.code;
};

describe('BR2.1-BR2.2 checkNickname', () => {
  it('accepts 2 and 8 graphemes, refuses 1 and 9', () => {
    expect(codeOf('민지')).toBe('OK');
    expect(codeOf('가나다라마바사아')).toBe('OK');
    expect(codeOf('민')).toBe('TOO_SHORT');
    expect(codeOf('가나다라마바사아자')).toBe('TOO_LONG');
  });

  it('refuses whitespace-only and non-text input as BLANK', () => {
    expect(codeOf('   ')).toBe('BLANK');
    expect(codeOf('\u{3000}\u{00A0} ')).toBe('BLANK');
    expect(codeOf('')).toBe('BLANK');
    expect(codeOf(undefined)).toBe('BLANK');
    expect(codeOf(42)).toBe('BLANK');
  });

  it('trims outer whitespace and collapses inner whitespace before counting', () => {
    const r = checkNickname('  하늘   바다  ');
    expect(r).toMatchObject({ ok: true, value: { nickname: '하늘 바다' } });
  });

  it('counts one emoji as one grapheme, including a ZWJ family emoji', () => {
    expect(countGraphemes('🌷')).toBe(1);
    expect(codeOf('🌷')).toBe('TOO_SHORT');
    expect(countGraphemes('👨‍👩‍👧‍👦')).toBe(1);
    expect(checkNickname('👨‍👩‍👧‍👦가족')).toMatchObject({ ok: true, value: { nickname: '👨‍👩‍👧‍👦가족' } });
  });

  it('removes zero-width and direction characters and Hangul fillers', () => {
    expect(cleanNickname('민\u{200B}지')).toBe('민지');
    expect(cleanNickname('\u{202E}민지\u{200E}')).toBe('민지');
    expect(cleanNickname('민\u{200D}지')).toBe('민지');
    expect(codeOf('\u{3164}\u{3164}')).toBe('BLANK');
  });

  it('refuses input above 64 code units as TOO_LONG before clean-up', () => {
    expect(codeOf(`민지${' '.repeat(63)}`)).toBe('TOO_LONG');
    expect(codeOf(`민지${'\u{200B}'.repeat(62)}`)).toBe('OK');
  });

  it('normalises to NFC so composed and decomposed Hangul are the same name', () => {
    const decomposed = '\u{1106}\u{1175}\u{11AB}\u{110C}\u{1175}'; // 민지 in conjoining jamo
    expect(decomposed).not.toBe('민지');
    const r = checkNickname(decomposed);
    expect(r).toMatchObject({ ok: true, value: { nickname: '민지' } });
  });
});

describe('BR2.3 nicknameKey', () => {
  it('treats "Minji" and "minji" as the same name', () => {
    expect(nicknameKey('Minji')).toBe(nicknameKey('minji'));
    expect(nicknameKey('MINJI')).toBe('minji');
  });

  it('keeps different names different', () => {
    expect(nicknameKey('민지')).not.toBe(nicknameKey('민지2'));
  });
});

describe('BR2.4 suggestionCandidates', () => {
  it('starts at 2 and keeps short names whole', () => {
    expect(suggestionCandidates('민지').slice(0, 3)).toEqual(['민지2', '민지3', '민지4']);
  });

  it('cuts graphemes off an 8-grapheme name so every suggestion stays within 8', () => {
    const list = suggestionCandidates('가나다라마바사아');
    expect(list[0]).toBe('가나다라마바사2');
    expect(list).toContain('가나다라마바10');
    expect(list).toContain('가나다라마999');
    expect(list.every((s) => countGraphemes(s) <= 8)).toBe(true);
  });

  it('does not split an emoji when cutting', () => {
    const list = suggestionCandidates('👨‍👩‍👧‍👦가나다라마바사');
    expect(list[0]).toBe('👨‍👩‍👧‍👦가나다라마바2');
    expect(list.every((s) => countGraphemes(s) <= 8)).toBe(true);
  });
});
