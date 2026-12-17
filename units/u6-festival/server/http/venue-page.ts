/**
 * The venue screen page (rules.md BR3.1; functional-spec W5):
 *
 *   GET /admin/venue -> the built venue.html with the approved asset list, or a redirect
 *
 * C6 requireAdmin runs first. Without a valid admin session (no cookie, a guest cookie,
 * an expired session) the answer is a redirect to the admin page, which shows the login.
 * The page is never served from a public path: the build output stays out of the static
 * `/assets/*` folder (Step 23 checks it). The approved asset list goes into the page like
 * the guest page's boot data (no "</script>" can close the element early).
 */
import type { FastifyInstance } from 'fastify';
import { ADMIN_PAGE_PATH, type AdminAccessApi } from '@contracts/admin-access';
import type { ServerLogger } from '../logger';
import { noStore, sendError, setU6ErrorHandler } from './reply';

export const VENUE_PAGE_PATH = '/admin/venue';
export const VENUE_BOOT_PLACEHOLDER = '<!--ourday-venue-->';
export const VENUE_BOOT_ELEMENT_ID = 'ourday-venue';

export interface VenueAsset {
  readonly id: string;
  readonly path: string;
  /** A folder entry's file names, so the screen draws only listed files (C4 file rule). */
  readonly files?: readonly string[];
}

/** JSON that is safe inside a <script> element: no "</script>", no line separators. */
function scriptSafeJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u{2028}/gu, '\\u2028')
    .replace(/\u{2029}/gu, '\\u2029');
}

export function renderVenuePage(template: string, assets: readonly VenueAsset[]): string {
  const script = `<script id="${VENUE_BOOT_ELEMENT_ID}" type="application/json">${scriptSafeJson({ assets })}</script>`;
  return template.replace(VENUE_BOOT_PLACEHOLDER, () => script);
}

export interface VenuePageDeps {
  readonly adminAccess: AdminAccessApi;
  /** The built venue.html; null when it is missing (the page then answers 503). */
  readonly template: string | null;
  readonly assets: readonly VenueAsset[];
  readonly logger: ServerLogger;
}

export async function registerVenuePage(app: FastifyInstance, deps: VenuePageDeps): Promise<void> {
  const page = deps.template === null ? null : renderVenuePage(deps.template, deps.assets);
  await app.register(async (scope) => {
    setU6ErrorHandler(scope, deps.logger);
    scope.get(VENUE_PAGE_PATH, async (request, reply) => {
      const admin = await deps.adminAccess.requireAdmin({ headers: request.headers });
      if (!admin.ok) {
        if (admin.error.code === 'INTERNAL') return sendError(reply, admin.error);
        return noStore(reply).redirect(ADMIN_PAGE_PATH, 302);
      }
      if (page === null) {
        deps.logger.error({ event: 'festival.venue_page_missing' }, 'venue.html not built');
        return sendError(reply, {
          code: 'PAGE_UNAVAILABLE',
          retryable: true,
          message: 'venue page not built',
        });
      }
      return noStore(reply)
        .header('x-frame-options', 'DENY')
        .type('text/html; charset=utf-8')
        .send(page);
    });
  });
}
