/**
 * Starting the Festival (rules.md BR5.1, BR5.3): the readiness fixed at server start is
 * checked first; production that is not ready answers FESTIVAL_NOT_READY (not retryable,
 * C2 is not called). Otherwise C2 changeMode(adminId, festival) decides, with U3's rules
 * (MODE_TRANSITION_NOT_ALLOWED from Memory Garden, a repeat changes nothing). Every try is
 * logged as `festival.start` with the admin id and the result code.
 *
 * Ending, undo and the Memory Garden change are U3's own API (U3 rules); only the start
 * goes through U6, because only the start needs the readiness check.
 */
import { err, type Result } from '@contracts/common';
import type { GardenState, GardenStateWriter } from '@contracts/garden-state';
import type { FestivalReadiness } from '../domain/readiness';
import type { ServerLogger } from './logger';

export const FESTIVAL_NOT_READY = 'FESTIVAL_NOT_READY';

export interface StartService {
  start(adminId: string): Promise<Result<GardenState>>;
}

export function createStartService(deps: {
  readonly readiness: () => FestivalReadiness;
  readonly gardenState: Pick<GardenStateWriter, 'changeMode'>;
  readonly logger: ServerLogger;
}): StartService {
  const log = (adminId: string, result: string, readiness: FestivalReadiness) =>
    deps.logger.info(
      {
        event: 'festival.start',
        adminId,
        result,
        environment: readiness.environment,
        ...(readiness.missingAssets.length > 0 ? { missingAssets: readiness.missingAssets } : {}),
      },
      'festival start',
    );

  return {
    async start(adminId) {
      const readiness = deps.readiness();
      if (!readiness.startAllowed) {
        log(adminId, FESTIVAL_NOT_READY, readiness);
        return err(
          FESTIVAL_NOT_READY,
          `festival pictures not approved: ${readiness.missingAssets.join(', ')}`,
        );
      }
      let changed: Result<GardenState>;
      try {
        changed = await deps.gardenState.changeMode(adminId, 'festival');
      } catch {
        changed = err('INTERNAL', 'changeMode threw', true);
      }
      log(adminId, changed.ok ? 'ok' : changed.error.code, readiness);
      return changed;
    },
  };
}
