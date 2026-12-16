/**
 * Environment values for the Festival readiness check (BR5.2, unit-test-instructions):
 * tests pass FLY_APP_NAME and NODE_ENV to the server instead of changing process.env.
 */
import type { FestivalEnv } from '../../domain/readiness';

/** A developer's machine or CI: no Fly app name, not production. */
export const DEVELOPMENT_ENV: FestivalEnv = { NODE_ENV: 'test' };
/** The preview Fly app. */
export const PREVIEW_ENV: FestivalEnv = { FLY_APP_NAME: 'ourday-preview', NODE_ENV: 'production' };
/** The production Fly app. */
export const PRODUCTION_ENV: FestivalEnv = { FLY_APP_NAME: 'ourday-prod', NODE_ENV: 'production' };
/** An app name nobody expected: must count as production. */
export const UNKNOWN_APP_ENV: FestivalEnv = { FLY_APP_NAME: 'ourday-renamed', NODE_ENV: 'test' };
/** The image run without a Fly app name. */
export const IMAGE_ENV: FestivalEnv = { NODE_ENV: 'production' };
