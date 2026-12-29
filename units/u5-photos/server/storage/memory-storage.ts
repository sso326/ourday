/**
 * In-memory photo store for each developer's machine (`PHOTO_STORAGE=memory`) and the
 * tests. Signed URLs are `memory://photo-store/<key>?signed=..&expires=..&signature=..`,
 * an HMAC over key, signing time and expiry with a secret made per instance. A browser
 * cannot open them; tests use `open(url, now)` to check that an unsigned, tampered or
 * expired URL does not open (AC5.2.4). Failure switches stand in for a failing Tigris.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { err, ok, type Result } from '@contracts/common';
import { storageUnavailable, type PhotoStorage } from './photo-storage';

const URL_PREFIX = 'memory://photo-store/';

type FailSwitch = ((key: string) => boolean) | undefined;

export interface MemoryPhotoStorage extends PhotoStorage {
  readonly objects: Map<string, Uint8Array>;
  /** Make an operation fail for the keys the function picks (prefix for `list`). */
  readonly fail: { put: FailSwitch; delete: FailSwitch; sign: FailSwitch; list: FailSwitch };
  /** Awaited before every put (tests hold processing slots with it). */
  beforePut: (() => Promise<void>) | null;
  /** Opens a signed URL as a browser would; answers the bytes or why it does not open. */
  open(url: string, now: Date): Result<Uint8Array>;
}

export function createMemoryPhotoStorage(): MemoryPhotoStorage {
  const secret = randomBytes(32);
  const objects = new Map<string, Uint8Array>();
  const signature = (key: string, signed: number, expires: number) =>
    createHmac('sha256', secret).update(`${key}\n${signed}\n${expires}`).digest('hex');

  const storage: MemoryPhotoStorage = {
    objects,
    fail: { put: undefined, delete: undefined, sign: undefined, list: undefined },
    beforePut: null,
    async put(key, bytes) {
      if (storage.beforePut) await storage.beforePut();
      if (storage.fail.put?.(key)) return storageUnavailable('put');
      objects.set(key, Uint8Array.from(bytes));
      return ok(undefined);
    },
    async get(key) {
      const bytes = objects.get(key);
      return bytes ? ok(Uint8Array.from(bytes)) : storageUnavailable('get');
    },
    async delete(key) {
      if (storage.fail.delete?.(key)) return storageUnavailable('delete');
      objects.delete(key);
      return ok(undefined);
    },
    async deletePrefix(prefix) {
      if (storage.fail.list?.(prefix)) return storageUnavailable('list');
      let deleted = 0;
      for (const key of [...objects.keys()].filter((k) => k.startsWith(prefix))) {
        if (storage.fail.delete?.(key)) return storageUnavailable('delete');
        objects.delete(key);
        deleted += 1;
      }
      return ok({ deleted });
    },
    async sign(key, signingDate, expiresInSeconds) {
      if (storage.fail.sign?.(key)) return storageUnavailable('sign');
      const signed = signingDate.getTime();
      const expires = signed + expiresInSeconds * 1000;
      const query = `signed=${signed}&expires=${expires}&signature=${signature(key, signed, expires)}`;
      return ok(`${URL_PREFIX}${key}?${query}`);
    },
    open(url, now) {
      if (!url.startsWith(URL_PREFIX)) return err('NOT_FOUND', 'not a memory store URL');
      const [path = '', query] = url.slice(URL_PREFIX.length).split('?', 2);
      if (query === undefined) return err('NOT_SIGNED', 'the store is private');
      const params = new URLSearchParams(query);
      const signed = Number(params.get('signed'));
      const expires = Number(params.get('expires'));
      const given = Buffer.from(params.get('signature') ?? '', 'hex');
      const expected = Buffer.from(signature(path, signed, expires), 'hex');
      if (given.length !== expected.length || !timingSafeEqual(given, expected))
        return err('NOT_SIGNED', 'bad signature');
      if (now.getTime() > expires) return err('EXPIRED', 'signed URL expired');
      const bytes = objects.get(path);
      return bytes ? ok(bytes) : err('NOT_FOUND', 'no such object');
    },
  };
  return storage;
}
