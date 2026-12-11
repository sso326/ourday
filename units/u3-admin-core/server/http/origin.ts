/**
 * Allowed-origin check for admin writes (BR1.5). Same rule as U1's guest
 * writes, kept inside U3 so U3 never imports U1: the Origin header must equal
 * one ALLOWED_ORIGINS entry exactly (scheme, host, port). A missing Origin or
 * the opaque "null" origin is refused.
 */

function normalizeOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

export type OriginCheck = (origin: string | string[] | undefined) => boolean;

export function createOriginCheck(allowedOrigins: readonly string[]): OriginCheck {
  const allowed = new Set(
    allowedOrigins.map((o) => normalizeOrigin(o)).filter((o): o is string => o !== null),
  );
  return (origin) => {
    // Several Origin headers are not something a browser sends.
    if (typeof origin !== 'string' || origin.length === 0 || origin === 'null') return false;
    return allowed.has(origin);
  };
}
