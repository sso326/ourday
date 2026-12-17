/**
 * Which environment this is and whether the Festival may start here (rules.md BR5.1,
 * BR5.2; infrastructure design [Q1] B; entities.md FestivalReadiness).
 *
 * - FLY_APP_NAME `ourday-preview` is preview; any other app name is production; with no
 *   app name (a developer's machine, CI) it is development unless NODE_ENV is production.
 *   A renamed app therefore errs on the blocking side (production).
 * - Production may start only when FES-001 to FES-003 are all approved; a list that could
 *   not be read counts as nothing approved. Preview and development may always start.
 *   The bloom, petals and couple pictures are never a start condition.
 */
import { REQUIRED_FESTIVAL_ASSETS } from './festival-limits';

export const ENVIRONMENTS = ['development', 'preview', 'production'] as const;
export type FestivalEnvironment = (typeof ENVIRONMENTS)[number];

export const PREVIEW_APP_NAME = 'ourday-preview';

export interface FestivalEnv {
  readonly FLY_APP_NAME?: string | undefined;
  readonly NODE_ENV?: string | undefined;
}

export interface FestivalReadiness {
  readonly environment: FestivalEnvironment;
  readonly requiredAssets: readonly string[];
  /** Required ids the approved list does not have (all of them when it could not be read). */
  readonly missingAssets: readonly string[];
  readonly startAllowed: boolean;
  /** The approved asset list could not be read at start, even after the retries. */
  readonly catalogReadFailed: boolean;
}

export function environmentOf(env: FestivalEnv): FestivalEnvironment {
  const app = env.FLY_APP_NAME?.trim();
  if (app) return app === PREVIEW_APP_NAME ? 'preview' : 'production';
  return env.NODE_ENV?.trim() === 'production' ? 'production' : 'development';
}

/** `approvedIds` null means the list could not be read. */
export function festivalReadiness(
  environment: FestivalEnvironment,
  approvedIds: ReadonlySet<string> | null,
): FestivalReadiness {
  const requiredAssets = [...REQUIRED_FESTIVAL_ASSETS];
  const missingAssets =
    approvedIds === null ? requiredAssets : requiredAssets.filter((id) => !approvedIds.has(id));
  return {
    environment,
    requiredAssets,
    missingAssets,
    startAllowed: environment !== 'production' || missingAssets.length === 0,
    catalogReadFailed: approvedIds === null,
  };
}
