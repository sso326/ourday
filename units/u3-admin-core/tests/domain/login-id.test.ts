import { describe, expect, it } from 'vitest';
import { checkLoginId, isLoginIdKeyTooLong, loginIdKey } from '../../domain/login-id';

describe('login id (BR1.1)', () => {
  it('folds spaces, Unicode form and case into one key', () => {
    expect(loginIdKey('  Groom ')).toBe('groom');
    const decomposed = '신부'.normalize('NFD');
    expect(loginIdKey(decomposed)).toBe('신부'.normalize('NFC'));
    expect(loginIdKey('ÉMILIE')).toBe(loginIdKey('émilie'));
  });

  it('keeps the shown id as typed (trimmed, NFC) and returns its key', () => {
    expect(checkLoginId('  Bride01 ')).toEqual({
      ok: true,
      value: { loginId: 'Bride01', loginIdKey: 'bride01' },
    });
  });

  it('accepts 3 and 32 characters, refuses 2 and 33', () => {
    expect(checkLoginId('abc').ok).toBe(true);
    expect(checkLoginId('a'.repeat(32)).ok).toBe(true);
    expect(checkLoginId('ab')).toMatchObject({ ok: false, error: { code: 'INVALID_LOGIN_ID' } });
    expect(checkLoginId('a'.repeat(33))).toMatchObject({
      ok: false,
      error: { code: 'INVALID_LOGIN_ID' },
    });
  });

  it('counts characters, not UTF-16 units, and ignores surrounding spaces for length', () => {
    expect(checkLoginId('🌸🌸🌸').ok).toBe(true);
    expect(checkLoginId('   ab   ').ok).toBe(false);
  });

  it('a login key of 64 characters is not too long; 65 is (BR1.1)', () => {
    expect(isLoginIdKeyTooLong('a'.repeat(64))).toBe(false);
    expect(isLoginIdKeyTooLong('a'.repeat(65))).toBe(true);
    expect(isLoginIdKeyTooLong(loginIdKey(`  ${'A'.repeat(64)}  `))).toBe(false);
  });

  it('counts the key in characters: 64 emoji are 128 UTF-16 units but not too long', () => {
    expect(isLoginIdKeyTooLong('🌸'.repeat(64))).toBe(false);
    expect(isLoginIdKeyTooLong('🌸'.repeat(65))).toBe(true);
  });
});
