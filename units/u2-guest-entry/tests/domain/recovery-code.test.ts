import { describe, expect, it } from 'vitest';
import {
  formatRecoveryCode,
  formatTypedCode,
  isRecoveryCode,
  MAX_RECOVERY_INPUT_LENGTH,
  normalizeRecoveryCode,
} from '../../domain/recovery-code';

describe('recovery code clean-up and display (BR3.1, BR4.1)', () => {
  it('accepts an exact code as it is', () => {
    expect(normalizeRecoveryCode('ABCD2345')).toBe('ABCD2345');
    expect(isRecoveryCode('ABCD2345')).toBe(true);
  });

  it('removes hyphens and spaces and upper-cases letters', () => {
    expect(normalizeRecoveryCode('abcd-2345')).toBe('ABCD2345');
    expect(normalizeRecoveryCode(' ab cd - 23 45 ')).toBe('ABCD2345');
    expect(normalizeRecoveryCode('AbCd\t2345')).toBe('ABCD2345');
  });

  it('refuses input longer than 64 characters before cleaning it', () => {
    const padded = `ABCD2345${' '.repeat(MAX_RECOVERY_INPUT_LENGTH - 8 + 1)}`;
    expect(padded.length).toBe(MAX_RECOVERY_INPUT_LENGTH + 1);
    expect(normalizeRecoveryCode(padded)).toBeNull();
    const atLimit = `ABCD2345${' '.repeat(MAX_RECOVERY_INPUT_LENGTH - 8)}`;
    expect(normalizeRecoveryCode(atLimit)).toBe('ABCD2345');
  });

  it('refuses the wrong length', () => {
    expect(normalizeRecoveryCode('ABCD234')).toBeNull();
    expect(normalizeRecoveryCode('ABCD23456')).toBeNull();
    expect(normalizeRecoveryCode('')).toBeNull();
  });

  it('refuses characters outside the alphabet (0, O, 1, I, symbols, Hangul)', () => {
    for (const bad of ['ABCD2340', 'ABCD234O', 'ABCD2341', 'ABCD234I', 'ABCD234!', 'ABCD234가']) {
      expect(normalizeRecoveryCode(bad)).toBeNull();
    }
    expect(normalizeRecoveryCode('abcd234o')).toBeNull();
  });

  it('refuses anything that is not text', () => {
    expect(normalizeRecoveryCode(undefined)).toBeNull();
    expect(normalizeRecoveryCode(12345678)).toBeNull();
    expect(normalizeRecoveryCode({ code: 'ABCD2345' })).toBeNull();
  });

  it('shows a hyphen after the fourth character, also while typing', () => {
    expect(formatRecoveryCode('ABCD2345')).toBe('ABCD-2345');
    expect(formatTypedCode('abcd')).toBe('ABCD');
    expect(formatTypedCode('abcd2')).toBe('ABCD-2');
    expect(formatTypedCode('ab cd-2345xyz')).toBe('ABCD-2345');
  });
});
