/**
 * The U5 photo store choice, read from the environment (composition only; no rules of
 * U5 live here). Kept out of main.ts, which starts the server when imported, so tests
 * can pass a fake environment object.
 *
 *   - All four Tigris names set (BUCKET_NAME, AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID,
 *     AWS_SECRET_ACCESS_KEY) -> the private Tigris bucket. AWS_REGION defaults to auto.
 *   - None of the four set and PHOTO_STORAGE=memory -> the in-memory store, on a
 *     developer's machine only. In a deployed environment (preview or production) it is
 *     refused: U5 starts off (STORAGE_UNAVAILABLE) and `photos.storage_unconfigured` is
 *     logged at error level with the reason, so photos never vanish on a restart
 *     (U5 infrastructure-specification "서버 시작", Unit-end review 2026-12-15).
 *   - Anything else -> no store: U5 starts off and the garden runs as usual.
 *
 * Deployed-environment signal: NODE_ENV=production. It is the only environment signal
 * in this repository: the Dockerfile sets `ENV NODE_ENV=production` in the image both
 * Fly apps (preview and production) run. A developer's machine leaves NODE_ENV unset
 * (or sets something else), so PHOTO_STORAGE=memory keeps working there.
 */
import { createMemoryPhotoStorage } from '../../../units/u5-photos/server/storage/memory-storage';
import type { PhotoStorage } from '../../../units/u5-photos/server/storage/photo-storage';
import {
  createTigrisPhotoStorage,
  type TigrisSettings,
} from '../../../units/u5-photos/server/storage/tigris-storage';

/** Why U5 is off. Fixed words only: never a setting's value. */
export type PhotoStorageOffReason =
  'not-configured' | 'tigris-settings-incomplete' | 'memory-store-refused-in-deployed-environment';

export type PhotoStorageConfig =
  | { readonly kind: 'tigris'; readonly settings: TigrisSettings }
  | { readonly kind: 'memory' }
  | { readonly kind: 'none'; readonly reason: PhotoStorageOffReason };

type Env = Readonly<Record<string, string | undefined>>;

const TIGRIS_NAMES = [
  'BUCKET_NAME',
  'AWS_ENDPOINT_URL_S3',
  'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY',
] as const;

/** True in the deployed image (Dockerfile `ENV NODE_ENV=production`), see above. */
export function isDeployedEnvironment(env: Env): boolean {
  return env.NODE_ENV?.trim() === 'production';
}

export function readPhotoStorageConfig(env: Env): PhotoStorageConfig {
  const [bucket, endpoint, accessKeyId, secretAccessKey] = TIGRIS_NAMES.map(
    (name) => env[name]?.trim() ?? '',
  );
  if (bucket && endpoint && accessKeyId && secretAccessKey) {
    return {
      kind: 'tigris',
      settings: {
        bucket,
        endpoint,
        accessKeyId,
        secretAccessKey,
        region: env.AWS_REGION?.trim() || 'auto',
      },
    };
  }
  const noneSet = !bucket && !endpoint && !accessKeyId && !secretAccessKey;
  if (!noneSet) return { kind: 'none', reason: 'tigris-settings-incomplete' };
  if (env.PHOTO_STORAGE?.trim() === 'memory') {
    return isDeployedEnvironment(env)
      ? { kind: 'none', reason: 'memory-store-refused-in-deployed-environment' }
      : { kind: 'memory' };
  }
  return { kind: 'none', reason: 'not-configured' };
}

/**
 * The store to hand to composeServer, and the reason U5 is off when there is none
 * (passed on as `photoStorageOffReason`; U5 logs it with photos.storage_unconfigured).
 */
export function photoStorageOf(config: PhotoStorageConfig): {
  readonly storage: PhotoStorage | null;
  readonly offReason: PhotoStorageOffReason | null;
} {
  if (config.kind === 'tigris')
    return { storage: createTigrisPhotoStorage(config.settings), offReason: null };
  if (config.kind === 'memory') return { storage: createMemoryPhotoStorage(), offReason: null };
  return { storage: null, offReason: config.reason };
}
