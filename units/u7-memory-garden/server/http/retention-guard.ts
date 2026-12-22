/**
 * The retention guard (rules.md BR4.6; infrastructure design): an `onRequest` hook on the root
 * app, added before any other Unit's routes. From closesAt on (server clock):
 * - GET or HEAD /garden gets the farewell page (no-store, CSP, no script);
 * - /admin, /admin/*, /assets/* and /healthz are answered as before;
 * - everything else (guest API, recovery, the guest socket upgrade, unknown paths) is
 *   410 RETENTION_ENDED, no-store.
 * Before closesAt, or while the window could not be read, the hook does nothing (the window
 * is then read again at most every 30 seconds, without making the request wait).
 * `retention.ended_request` logs the method, the status and the first two path segments.
 */
import type { FastifyInstance } from 'fastify';
import { classifyRetentionRequest, pathPrefix } from '../../domain/retention-paths';
import { hasClosed } from '../../domain/retention-window';
import type { Clock } from '../clock';
import type { ServerLogger } from '../logger';
import type { RetentionWindowSource } from '../retention-window-loader';
import { FAREWELL_CSP, renderFarewellPage } from './farewell-page';
import { noStore, retentionEnded, sendError } from './reply';

export interface RetentionGuardDeps {
  readonly windowSource: RetentionWindowSource;
  /** URL of the approved farewell picture, or null. */
  readonly farewellPictureUrl: string | null;
  readonly clock: Clock;
  readonly logger: ServerLogger;
}

export function registerRetentionGuard(app: FastifyInstance, deps: RetentionGuardDeps): void {
  let farewellHtml: string | null = null;
  app.addHook('onRequest', async (request, reply) => {
    const loaded = deps.windowSource.current();
    if (loaded === null) {
      void deps.windowSource.ensure();
      return;
    }
    if (!hasClosed(loaded.window, deps.clock.now())) return;
    const route = classifyRetentionRequest(request.method, request.url);
    if (route === 'pass') return;
    if (route === 'farewell') {
      farewellHtml ??= renderFarewellPage({
        weddingDate: loaded.weddingDate,
        venueName: loaded.venueName,
        invitationUrl: loaded.invitationUrl,
        pictureUrl: deps.farewellPictureUrl,
      });
      deps.logger.info(
        { event: 'retention.ended_request', method: request.method, path: '/garden', status: 200 },
        'farewell page',
      );
      return noStore(reply)
        .status(200)
        .header('content-security-policy', FAREWELL_CSP)
        .type('text/html; charset=utf-8')
        .send(farewellHtml);
    }
    deps.logger.info(
      {
        event: 'retention.ended_request',
        method: request.method,
        path: pathPrefix(request.url),
        status: 410,
      },
      'request after the retention end',
    );
    return sendError(reply, retentionEnded(), 410);
  });
}
