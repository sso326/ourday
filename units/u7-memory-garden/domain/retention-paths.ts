/**
 * What happens to a request after the retention end (rules.md BR4.6; infrastructure design:
 * the guard lets /admin/*, /assets/* and /healthz through).
 * - farewell: GET or HEAD /garden gets the farewell page.
 * - pass:     /admin, /admin/*, /assets/*, /healthz are answered as before.
 * - gone:     everything else (the guest API, recovery, the guest socket) is 410.
 * The path is tidied first: the query string goes, repeated slashes fold and a trailing slash
 * is dropped, so `/garden/?x=1` and `//garden` are /garden.
 */

export type RetentionRoute = 'farewell' | 'pass' | 'gone';

/** The path without query or fragment, with single slashes and no trailing slash. */
export function normalizePath(url: string): string {
  const path = url.split(/[?#]/, 1)[0] ?? '';
  const folded = `/${path
    .split('/')
    .filter((part) => part.length > 0)
    .join('/')}`;
  return folded;
}

export function classifyRetentionRequest(method: string, url: string): RetentionRoute {
  const path = normalizePath(url);
  if (path === '/admin' || path.startsWith('/admin/')) return 'pass';
  if (path.startsWith('/assets/') || path === '/healthz') return 'pass';
  const verb = method.toUpperCase();
  if (path === '/garden' && (verb === 'GET' || verb === 'HEAD')) return 'farewell';
  return 'gone';
}

const PLAIN_SEGMENT = /^[a-z][a-z-]{0,23}$/;

/**
 * The first two path segments, for the ended-request log. A segment that is not a short plain
 * word (an id, a code, anything a guest typed) is written as `*`, and the query never shows.
 */
export function pathPrefix(url: string): string {
  const segments = normalizePath(url).split('/').filter(Boolean).slice(0, 2);
  return `/${segments.map((s) => (PLAIN_SEGMENT.test(s) ? s : '*')).join('/')}`;
}
