/**
 * Secrets and hashes (BR4.1, BR4.4, BR4.5, ADR-008).
 * Raw secrets leave the server only in the `ourday_guest` cookie; only hashes are stored.
 */
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';

/** 256 random bits, base64url (43 characters). */
export function generateSecret(): string {
  return randomBytes(32).toString('base64url');
}

/** SHA-256 hex of a secret or registration key. */
export function hashSecret(secret: string): string {
  return createHash('sha256').update(secret, 'utf8').digest('hex');
}

/**
 * Client address -> throttle source key, keyed with CLIENT_IP_HASH_SECRET so the
 * stored value cannot be reversed by trying every address.
 */
export function hashClientIp(clientIp: string, hashSecret: string): string {
  return createHmac('sha256', hashSecret).update(clientIp, 'utf8').digest('hex');
}

/**
 * U2 BR3.1: recovery codes use these 32 characters (no 0, O, 1, I). 32 divides 256,
 * so `byte % 32` picks every character with the same chance.
 */
export const RECOVERY_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const RECOVERY_CODE_LENGTH = 8;

/** U2 BR3.1: 8 characters from a cryptographically secure source (~40 bits). */
export function generateRecoveryCode(): string {
  const bytes = randomBytes(RECOVERY_CODE_LENGTH);
  let code = '';
  for (const byte of bytes) code += RECOVERY_CODE_ALPHABET[byte % RECOVERY_CODE_ALPHABET.length];
  return code;
}

/**
 * U2 BR3.2: a recovery code is stored only as HMAC-SHA256 keyed with
 * RECOVERY_HASH_SECRET. A plain hash of an 8-character code could be reversed by
 * trying every code if the table leaked.
 */
export function hashRecoveryCode(code: string, recoveryHashSecret: string): string {
  return createHmac('sha256', recoveryHashSecret).update(code, 'utf8').digest('hex');
}

/** Opaque server-made identifier (guests cannot choose it). */
export function newId(): string {
  return randomUUID();
}

/** Registration keys come from the browser: accept only a sane opaque token. */
export function isValidRegistrationKey(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{16,128}$/.test(value);
}

/**
 * End of the retention day in Korea time (BR4.2): "2028-02-27" -> 2028-02-27T15:00:00Z.
 * Returns null for anything that is not a real calendar date.
 */
export function endOfKoreanDay(date: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const midnightUtc = Date.UTC(year, month - 1, day);
  if (new Date(midnightUtc).toISOString().slice(0, 10) !== date) return null;
  // Korea is UTC+9 all year: the day ends at 24:00 KST = 15:00 UTC the same date.
  return new Date(midnightUtc + 15 * 60 * 60 * 1000);
}
