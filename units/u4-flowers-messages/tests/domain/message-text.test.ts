// BR3.1 clean-up and the 60/61 boundaries with grapheme clusters.
import { describe, expect, it } from 'vitest';
import {
  cleanMessage,
  countVisibleCharacters,
  MESSAGE_MAX_LENGTH,
} from '../../domain/message-text';

const FAMILY = '👨‍👩‍👧‍👦';
const THUMB_TONE = '👍🏽';
const FLAG = '🇰🇷';
// 한 + decomposed 글 (ᄀ ᅳ ᆯ): NFC makes it one syllable.
const JAMO = '글';

const codeOf = (raw: string) => {
  const r = cleanMessage(raw);
  return r.ok ? 'OK' : r.error.code;
};

describe('cleanMessage (BR3.1)', () => {
  it('keeps 60 visible characters and refuses 61', () => {
    expect(cleanMessage('가'.repeat(60))).toEqual({ ok: true, value: '가'.repeat(60) });
    expect(codeOf('가'.repeat(61))).toBe('MESSAGE_TOO_LONG');
    expect(MESSAGE_MAX_LENGTH).toBe(60);
  });

  it.each([
    ['family emoji', FAMILY],
    ['skin tone emoji', THUMB_TONE],
    ['flag', FLAG],
    ['decomposed Hangul', JAMO],
  ])('counts a %s as one character at the 60/61 edge', (_name, unit) => {
    expect(countVisibleCharacters(unit.normalize('NFC'))).toBe(1);
    expect(codeOf('가'.repeat(59) + unit)).toBe('OK');
    expect(codeOf('가'.repeat(60) + unit)).toBe('MESSAGE_TOO_LONG');
  });

  it('turns decomposed Hangul into NFC syllables', () => {
    expect(cleanMessage(JAMO)).toEqual({ ok: true, value: '글' });
  });

  it('counts a line break as one, and \\r\\n as one line break', () => {
    expect(cleanMessage('가\r\n나\r다')).toEqual({ ok: true, value: '가\n나\n다' });
    const fifty9 = '가'.repeat(59);
    expect(codeOf(`${fifty9.slice(0, 30)}\r\n${fifty9.slice(30)}`)).toBe('OK');
    expect(codeOf(`${'가'.repeat(30)}\r\n${'가'.repeat(30)}`)).toBe('MESSAGE_TOO_LONG');
  });

  it('trims spaces and line breaks at both ends, and turns tabs into spaces', () => {
    expect(cleanMessage('  \n 축하해요\t행복하세요 \n')).toEqual({
      ok: true,
      value: '축하해요 행복하세요',
    });
  });

  it('refuses a blank message', () => {
    expect(codeOf('')).toBe('MESSAGE_BLANK');
    expect(codeOf(' \t\r\n ')).toBe('MESSAGE_BLANK');
  });

  it('refuses control characters other than line break and tab', () => {
    expect(codeOf('안녕\u0000')).toBe('MESSAGE_INVALID');
    expect(codeOf('안\u0007녕')).toBe('MESSAGE_INVALID');
    expect(codeOf('안\u001B[31m녕')).toBe('MESSAGE_INVALID');
    expect(codeOf('안\u0085녕')).toBe('MESSAGE_INVALID');
  });

  it('keeps text that looks like HTML exactly (BR3.5 shows it as text)', () => {
    expect(cleanMessage('<script>alert(1)</script>')).toEqual({
      ok: true,
      value: '<script>alert(1)</script>',
    });
  });
});
