/**
 * Reads the approved asset list once at server start and fixes the Festival readiness
 * (rules.md BR5.1; infrastructure-specification "준비 상태"; project.md Mandated):
 * one read, then up to three more one second apart; if every try fails the readiness is
 * `catalogReadFailed` (production then may not start the Festival) and the server still
 * starts, so the garden entry and movement stay up. The result is logged once as
 * `festival.readiness` with ids only.
 *
 * The list is the built catalog JSON (`dist/asset-catalog.json`); only entries with
 * `status: approved` count. A list whose shape is wrong counts as unreadable.
 */
import { z } from 'zod';
import { READINESS_RETRIES, READINESS_RETRY_WAIT_MS } from '../domain/festival-limits';
import {
  environmentOf,
  festivalReadiness,
  type FestivalEnv,
  type FestivalReadiness,
} from '../domain/readiness';
import { errorFields, type ServerLogger } from './logger';

const catalogShape = z.object({
  assets: z.array(z.object({ id: z.string(), status: z.string() }).loose()),
});

/** Approved ids of a catalog, or null when the value is not a catalog. */
export function approvedIdsOf(catalog: unknown): Set<string> | null {
  const parsed = catalogShape.safeParse(catalog);
  if (!parsed.success) return null;
  return new Set(parsed.data.assets.filter((a) => a.status === 'approved').map((a) => a.id));
}

export interface ReadinessLoaderOptions {
  readonly env: FestivalEnv;
  /** Reads the approved asset list (throws or answers a wrong shape when it cannot). */
  readonly readCatalog: () => Promise<unknown>;
  readonly logger: ServerLogger;
  /** Waits between tries; tests record it instead of sleeping. */
  readonly wait?: (ms: number) => Promise<void>;
  readonly retries?: number;
  readonly retryWaitMs?: number;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function loadFestivalReadiness(
  options: ReadinessLoaderOptions,
): Promise<FestivalReadiness> {
  const environment = environmentOf(options.env);
  const retries = options.retries ?? READINESS_RETRIES;
  const wait = options.wait ?? sleep;
  let approved: Set<string> | null = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    if (attempt > 0) await wait(options.retryWaitMs ?? READINESS_RETRY_WAIT_MS);
    try {
      approved = approvedIdsOf(await options.readCatalog());
      if (approved !== null) break;
      options.logger.warn(
        { event: 'festival.readiness_retry', attempt: attempt + 1, errorName: 'InvalidCatalog' },
        'approved asset list has the wrong shape',
      );
    } catch (error) {
      options.logger.warn(
        { event: 'festival.readiness_retry', attempt: attempt + 1, ...errorFields(error) },
        'approved asset list could not be read',
      );
    }
  }
  const readiness = festivalReadiness(environment, approved);
  const line = {
    event: 'festival.readiness',
    environment: readiness.environment,
    missingAssets: readiness.missingAssets,
    catalogReadFailed: readiness.catalogReadFailed,
    startAllowed: readiness.startAllowed,
  };
  if (readiness.startAllowed && !readiness.catalogReadFailed)
    options.logger.info(line, 'festival readiness');
  else options.logger.warn(line, 'festival readiness');
  return readiness;
}
