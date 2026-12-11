/**
 * Admin login id rules (BR1.1, entities.md AdminAccount).
 * The key used for comparison: trim, NFC, then lower-case. Length 3-32 characters
 * (code points) after trimming and NFC.
 */
import { err, ok, type Result } from '@contracts/common';

export const LOGIN_ID_MIN_LENGTH = 3;
export const LOGIN_ID_MAX_LENGTH = 32;
/**
 * A typed login id whose key is longer than this cannot be any account (accounts
 * stop at 32), so login answers INVALID_LOGIN without a lock record or a password
 * comparison (BR1.1).
 */
export const LOGIN_ID_KEY_MAX_LENGTH = 64;

/** Comparison key for a login id (BR1.1). Locale-independent lower-casing. */
export function loginIdKey(raw: string): string {
  return raw.trim().normalize('NFC').toLowerCase();
}

/** True when the key has more than 64 characters (code points), BR1.1. */
export function isLoginIdKeyTooLong(key: string): boolean {
  return [...key].length > LOGIN_ID_KEY_MAX_LENGTH;
}

/** The id as shown (trimmed, NFC) and its key; INVALID_LOGIN_ID when the length is out of range. */
export function checkLoginId(raw: string): Result<{ loginId: string; loginIdKey: string }> {
  const loginId = raw.trim().normalize('NFC');
  const length = [...loginId].length;
  if (length < LOGIN_ID_MIN_LENGTH || length > LOGIN_ID_MAX_LENGTH) {
    return err(
      'INVALID_LOGIN_ID',
      `login id must be ${LOGIN_ID_MIN_LENGTH}-${LOGIN_ID_MAX_LENGTH} characters`,
    );
  }
  return ok({ loginId, loginIdKey: loginId.toLowerCase() });
}
