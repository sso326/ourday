// The photo store main.ts picks from the environment (Unit-end review fix R-04): the
// memory store is refused in a deployed environment (NODE_ENV=production, set by the
// Dockerfile), and U5 then starts off with photos.storage_unconfigured at error level
// giving the reason only (infrastructure-specification "서버 시작", monitoring-design).
// Every value below is a test placeholder, not a real setting.
import { afterEach, describe, expect, it } from 'vitest';
import {
  isDeployedEnvironment,
  photoStorageOf,
  readPhotoStorageConfig,
} from '../support/app-storage-config';
import {
  call,
  errorCodeOf,
  registerGuest,
  startTestServer,
  u5Of,
  type TestServer,
} from '../support/test-server';

const TIGRIS = {
  BUCKET_NAME: 'test-bucket',
  AWS_ENDPOINT_URL_S3: 'https://store.test',
  AWS_ACCESS_KEY_ID: 'test-access-key-id',
  AWS_SECRET_ACCESS_KEY: 'test-placeholder-not-a-secret',
} as const;

describe('readPhotoStorageConfig', () => {
  it('four Tigris names present -> Tigris (region auto unless given), in any environment', () => {
    expect(readPhotoStorageConfig({ ...TIGRIS })).toEqual({
      kind: 'tigris',
      settings: {
        bucket: 'test-bucket',
        endpoint: 'https://store.test',
        accessKeyId: 'test-access-key-id',
        secretAccessKey: 'test-placeholder-not-a-secret',
        region: 'auto',
      },
    });
    const deployed = readPhotoStorageConfig({
      ...TIGRIS,
      AWS_REGION: 'iad',
      NODE_ENV: 'production',
      PHOTO_STORAGE: 'memory',
    });
    expect(deployed).toMatchObject({ kind: 'tigris', settings: { region: 'iad' } });
  });

  it('memory with NODE_ENV unset or not production -> the memory store', () => {
    expect(readPhotoStorageConfig({ PHOTO_STORAGE: 'memory' })).toEqual({ kind: 'memory' });
    expect(readPhotoStorageConfig({ PHOTO_STORAGE: 'memory', NODE_ENV: 'development' })).toEqual({
      kind: 'memory',
    });
    const chosen = photoStorageOf({ kind: 'memory' });
    expect(chosen.storage).not.toBeNull();
    expect(chosen.offReason).toBeNull();
  });

  it('memory with NODE_ENV=production -> off, with the reason (no store made)', () => {
    const config = readPhotoStorageConfig({ PHOTO_STORAGE: 'memory', NODE_ENV: 'production' });
    expect(config).toEqual({
      kind: 'none',
      reason: 'memory-store-refused-in-deployed-environment',
    });
    expect(photoStorageOf(config)).toEqual({
      storage: null,
      offReason: 'memory-store-refused-in-deployed-environment',
    });
  });

  it('nothing set -> off; some Tigris names only -> off; reasons never carry a value', () => {
    expect(readPhotoStorageConfig({})).toEqual({ kind: 'none', reason: 'not-configured' });
    expect(readPhotoStorageConfig({ NODE_ENV: 'production' })).toEqual({
      kind: 'none',
      reason: 'not-configured',
    });
    const partial = readPhotoStorageConfig({
      BUCKET_NAME: TIGRIS.BUCKET_NAME,
      AWS_SECRET_ACCESS_KEY: TIGRIS.AWS_SECRET_ACCESS_KEY,
      PHOTO_STORAGE: 'memory',
    });
    expect(partial).toEqual({ kind: 'none', reason: 'tigris-settings-incomplete' });
    expect(JSON.stringify(partial)).not.toContain(TIGRIS.AWS_SECRET_ACCESS_KEY);
  });

  it('only NODE_ENV=production counts as deployed', () => {
    expect(isDeployedEnvironment({ NODE_ENV: 'production' })).toBe(true);
    expect(isDeployedEnvironment({ NODE_ENV: ' production ' })).toBe(true);
    for (const value of [undefined, '', 'development', 'test', 'Production'])
      expect(isDeployedEnvironment({ NODE_ENV: value })).toBe(false);
  });
});

describe('the composed server with the memory store refused (NODE_ENV=production)', () => {
  let server: TestServer | null = null;
  afterEach(async () => {
    await server?.close();
    server = null;
  });

  it('starts with U5 off, logs photos.storage_unconfigured at error level with the reason only, and the garden still answers', async () => {
    const chosen = photoStorageOf(
      readPhotoStorageConfig({ PHOTO_STORAGE: 'memory', NODE_ENV: 'production' }),
    );
    expect(chosen.storage).toBeNull();
    server = await startTestServer({
      storage: null,
      ...(chosen.offReason ? { storageOffReason: chosen.offReason } : {}),
      uploadsOpen: false,
    });
    expect(u5Of(server).photos).toBe('off');
    const lines = server.logger.find('photos.storage_unconfigured');
    expect(lines).toHaveLength(1);
    expect(lines[0]?.level).toBe('error');
    expect(lines[0]?.obj).toEqual({
      event: 'photos.storage_unconfigured',
      reason: 'memory-store-refused-in-deployed-environment',
    });
    const guest = await registerGuest(server, '민지');
    expect(errorCodeOf(await call(server, 'GET', '/api/photos', { cookie: guest.cookie }))).toBe(
      'STORAGE_UNAVAILABLE',
    );
  });
});
