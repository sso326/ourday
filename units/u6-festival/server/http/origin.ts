/**
 * Allowed-origin check for U6 writes (start, heartbeat). Same rule as the other Units,
 * kept inside U6 so U6 never imports another Unit: the Origin header must equal one
 * allowed origin exactly (scheme, host, port). A missing Origin, several Origin headers,
 * or the opaque "null" origin is refused.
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
    if (typeof origin !== 'string' || origin.length === 0 || origin === 'null') return false;
    return allowed.has(origin);
  };
}
