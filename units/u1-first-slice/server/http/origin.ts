/**
 * Request origin and client address (BR4.4, BR4.8, infrastructure-specification).
 * - Origin must exactly match one entry of ALLOWED_ORIGINS (scheme, host, port).
 * - The client address comes only from Fly's `Fly-Client-IP`; `X-Forwarded-For`
 *   can be set by the browser and is never trusted. Missing -> 'unknown'.
 */
import { isIP } from 'node:net';
import type { HttpRequest } from '@contracts/guest-identity';

export const UNKNOWN_CLIENT_IP = 'unknown';

function normalizeOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** Parses a comma-separated ALLOWED_ORIGINS value; throws on an entry that is not an origin (fail fast). */
export function parseAllowedOrigins(value: string): string[] {
  const origins = value
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return origins.map((entry) => {
    const normalized = normalizeOrigin(entry);
    if (!normalized || normalized !== entry.replace(/\/$/, '')) {
      throw new Error(`ALLOWED_ORIGINS entry is not a plain origin: ${entry}`);
    }
    return normalized;
  });
}

export function createOriginCheck(
  allowedOrigins: readonly string[],
): (origin: string | undefined) => boolean {
  const allowed = new Set(
    allowedOrigins.map((o) => normalizeOrigin(o)).filter((o): o is string => o !== null),
  );
  return (origin) => {
    if (!origin || origin === 'null') return false;
    // Compare the raw header: a browser always sends the exact serialized origin.
    return allowed.has(origin);
  };
}

export function clientIpOf(headers: HttpRequest['headers']): string {
  const raw = headers['fly-client-ip'];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  return value && isIP(value) !== 0 ? value : UNKNOWN_CLIENT_IP;
}
