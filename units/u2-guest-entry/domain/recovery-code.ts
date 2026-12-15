/**
 * Recovery code input and display (BR3.1, BR4.1). Pure; used by the server
 * before C1 verifyCredential and by the guest app while typing.
 */

/** BR3.1: 32 characters, no 0, O, 1, I. Same set U1 makes codes from. */
export const RECOVERY_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const RECOVERY_CODE_LENGTH = 8;
/** BR4.1: longer input is refused before any clean-up. */
export const MAX_RECOVERY_INPUT_LENGTH = 64;

const CODE_PATTERN = new RegExp(`^[${RECOVERY_CODE_ALPHABET}]{${RECOVERY_CODE_LENGTH}}$`);
const SEPARATORS = /[\s-]/g;

/** True when `code` is exactly 8 characters of the BR3.1 alphabet. */
export function isRecoveryCode(code: string): boolean {
  return CODE_PATTERN.test(code);
}

/**
 * BR4.1: removes hyphens and spaces and upper-cases letters, then checks the
 * format. Returns the clean code, or null for anything that is not a code
 * (not text, longer than 64 characters, wrong length or characters).
 */
export function normalizeRecoveryCode(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > MAX_RECOVERY_INPUT_LENGTH) return null;
  const cleaned = input.replace(SEPARATORS, '').toUpperCase();
  return isRecoveryCode(cleaned) ? cleaned : null;
}

/** BR3.1 display: "ABCD-2345". The hyphen is not part of the code. */
export function formatRecoveryCode(code: string): string {
  return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

/**
 * What the code field shows while the guest types (W5 step 2): upper case,
 * separators dropped, at most 8 characters, a hyphen after the fourth.
 */
export function formatTypedCode(raw: string): string {
  const cleaned = raw.slice(0, MAX_RECOVERY_INPUT_LENGTH).replace(SEPARATORS, '').toUpperCase();
  return formatRecoveryCode(cleaned.slice(0, RECOVERY_CODE_LENGTH));
}
