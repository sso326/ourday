/**
 * The photo store shape (infrastructure-specification "사진 저장소"). One private bucket,
 * two files per photo, nothing public: guests only ever get short-lived signed URLs.
 * Implementations: Tigris (S3 API) for preview and production, memory for each
 * developer's machine and the tests.
 *
 * Every operation answers a Result and never throws. A failure is
 * STORAGE_UNAVAILABLE (retryable): the caller decides what to undo, and
 * `withStoreLogging` writes `photos.store_failed` (monitoring-design.md).
 */
import { err, type Result } from '@contracts/common';
import { errorFields, type ServerLogger } from '../logger';

export const STORAGE_UNAVAILABLE = 'STORAGE_UNAVAILABLE';

/** Every U5 object lives under this prefix; scope-all deletion empties it (BR6.2). */
export const PHOTO_PREFIX = 'photos/';

export const displayKey = (photoId: string) => `${PHOTO_PREFIX}${photoId}/display.jpg`;
export const thumbKey = (photoId: string) => `${PHOTO_PREFIX}${photoId}/thumb.jpg`;
export const filesOfPhoto = (photoId: string): readonly [string, string] => [
  displayKey(photoId),
  thumbKey(photoId),
];

export interface PhotoStorage {
  /** Stores a JPEG at `key`, replacing what was there. */
  put(key: string, bytes: Uint8Array): Promise<Result<void>>;
  /** Reads the stored JPEG for an authenticated administrator export. */
  get(key: string): Promise<Result<Uint8Array>>;
  /** Removes `key`; a key that is not there is not an error. */
  delete(key: string): Promise<Result<void>>;
  /** Removes every object whose key starts with `prefix`. */
  deletePrefix(prefix: string): Promise<Result<{ readonly deleted: number }>>;
  /** A GET URL signed at `signingDate`, valid for `expiresInSeconds` from then. */
  sign(key: string, signingDate: Date, expiresInSeconds: number): Promise<Result<string>>;
}

export type StoreOperation = 'put' | 'get' | 'delete' | 'sign';

/**
 * The failure result. With a cause, its class name and code (never its message, which
 * may echo a key or a URL) go into the developer message for the log.
 */
export function storageUnavailable<T = never>(operation: string, cause?: unknown): Result<T> {
  let detail = '';
  if (cause !== undefined) {
    const f = errorFields(cause);
    detail = f.errorCode === undefined ? ` [${f.errorName}]` : ` [${f.errorName}:${f.errorCode}]`;
  }
  return err<T>(STORAGE_UNAVAILABLE, `photo store ${operation} failed${detail}`, true);
}

/**
 * Logs `photos.store_failed` (error level) for every failed operation, with the
 * operation name only: never the key's photo, a URL or the bytes.
 */
export function withStoreLogging(storage: PhotoStorage, logger: ServerLogger): PhotoStorage {
  const logged = async <T>(
    operation: StoreOperation,
    run: () => Promise<Result<T>>,
  ): Promise<Result<T>> => {
    let result: Result<T>;
    try {
      result = await run();
    } catch (error) {
      logger.error({ event: 'photos.store_failed', operation, ...errorFields(error) });
      return storageUnavailable<T>(operation);
    }
    if (!result.ok)
      logger.error({ event: 'photos.store_failed', operation, detail: result.error.message });
    return result;
  };
  return {
    put: (key, bytes) => logged('put', () => storage.put(key, bytes)),
    get: (key) => logged('get', () => storage.get(key)),
    delete: (key) => logged('delete', () => storage.delete(key)),
    deletePrefix: (prefix) => logged('delete', () => storage.deletePrefix(prefix)),
    sign: (key, signingDate, expiresIn) =>
      logged('sign', () => storage.sign(key, signingDate, expiresIn)),
  };
}
