/**
 * Admin password hashing with Node's built-in scrypt (BR1.1, entities.md
 * AdminAccount, [Q1] A). No new package.
 *
 * Stored form: `scrypt$<N>$<r>$<p>$<salt base64url>$<hash base64url>`, so the
 * cost travels with the hash and can be raised later without breaking old ones.
 * Salt is 16 random bytes. Comparison is constant-time. When the account does
 * not exist, the caller compares against a dummy hash of the same cost so both
 * paths take about the same time.
 *
 * Passwords are NFC-normalized before hashing, so the same Korean password typed
 * on different phones compares equal.
 */
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

export interface ScryptParams {
  /** CPU/memory cost, a power of two. */
  readonly N: number;
  readonly r: number;
  readonly p: number;
  /** Derived key length in bytes. */
  readonly keyLength: number;
}

/** Production cost: 32 MiB of memory per hash (128 * N * r). Measured on the Fly machine at deploy. */
export const DEFAULT_HASH_PARAMS: ScryptParams = { N: 2 ** 15, r: 8, p: 1, keyLength: 32 };
export const SALT_BYTES = 16;
/** Upper bounds when reading a stored hash, so a bad row cannot ask for huge memory. */
const MAX_N = 2 ** 20;
const MAX_R = 32;
const MAX_P = 16;

const PREFIX = 'scrypt';

function derive(password: string, salt: Buffer, params: ScryptParams): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password.normalize('NFC'),
      salt,
      params.keyLength,
      { N: params.N, r: params.r, p: params.p, maxmem: 256 * params.N * params.r },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

function isPowerOfTwo(n: number): boolean {
  return Number.isInteger(n) && n > 1 && (n & (n - 1)) === 0;
}

function checkParams(params: ScryptParams): void {
  if (!isPowerOfTwo(params.N) || params.N > MAX_N)
    throw new Error('scrypt N must be a power of two');
  if (!Number.isInteger(params.r) || params.r < 1 || params.r > MAX_R)
    throw new Error('bad scrypt r');
  if (!Number.isInteger(params.p) || params.p < 1 || params.p > MAX_P)
    throw new Error('bad scrypt p');
  if (!Number.isInteger(params.keyLength) || params.keyLength < 16 || params.keyLength > 64)
    throw new Error('bad scrypt key length');
}

export async function hashPassword(
  password: string,
  params: ScryptParams = DEFAULT_HASH_PARAMS,
): Promise<string> {
  checkParams(params);
  const salt = randomBytes(SALT_BYTES);
  const key = await derive(password, salt, params);
  return [
    PREFIX,
    params.N,
    params.r,
    params.p,
    salt.toString('base64url'),
    key.toString('base64url'),
  ].join('$');
}

interface ParsedHash {
  readonly params: ScryptParams;
  readonly salt: Buffer;
  readonly key: Buffer;
}

export function parseStoredHash(stored: string): ParsedHash | null {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== PREFIX) return null;
  const [, n, r, p, salt, key] = parts;
  const keyBytes = Buffer.from(key ?? '', 'base64url');
  const params: ScryptParams = {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    keyLength: keyBytes.length,
  };
  try {
    checkParams(params);
  } catch {
    return null;
  }
  const saltBytes = Buffer.from(salt ?? '', 'base64url');
  if (saltBytes.length < SALT_BYTES) return null;
  return { params, salt: saltBytes, key: keyBytes };
}

/** True only when the password matches. A malformed stored value is simply false. */
export async function verifyPassword(stored: string, password: string): Promise<boolean> {
  const parsed = parseStoredHash(stored);
  if (!parsed) return false;
  const candidate = await derive(password, parsed.salt, parsed.params);
  return candidate.length === parsed.key.length && timingSafeEqual(candidate, parsed.key);
}

/** A hash of a random secret nobody knows, for the "no such account" path. */
export function createDummyHash(params: ScryptParams = DEFAULT_HASH_PARAMS): Promise<string> {
  return hashPassword(randomBytes(32).toString('base64url'), params);
}

/**
 * Slow comparisons allowed at once in this server process (BR1.1). One server
 * machine runs, so this is the limit for the whole service (infrastructure design).
 */
export const MAX_CONCURRENT_COMPARISONS = 2;

export type GateOutcome<T> = { readonly ran: true; readonly value: T } | { readonly ran: false };

/** Runs a task only when fewer than `max` are running; otherwise does not run it. */
export interface ComparisonGate {
  tryRun<T>(task: () => Promise<T>): Promise<GateOutcome<T>>;
  /** Tasks running now. */
  running(): number;
}

export function createComparisonGate(max: number = MAX_CONCURRENT_COMPARISONS): ComparisonGate {
  if (!Number.isInteger(max) || max < 1) throw new Error('comparison gate needs max >= 1');
  let running = 0;
  return {
    async tryRun<T>(task: () => Promise<T>): Promise<GateOutcome<T>> {
      if (running >= max) return { ran: false };
      running += 1;
      try {
        return { ran: true, value: await task() };
      } finally {
        running -= 1;
      }
    },
    running: () => running,
  };
}
