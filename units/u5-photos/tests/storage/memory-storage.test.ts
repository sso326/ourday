// The memory photo store and the store logging wrapper (plan Step 11).
import { describe, expect, it } from 'vitest';
import { createMemoryPhotoStorage } from '../../server/storage/memory-storage';
import { displayKey, thumbKey, withStoreLogging } from '../../server/storage/photo-storage';
import { signingWindow } from '../../domain/signing-window';
import { createCapturingLogger } from '../support/capturing-logger';

const bytes = new Uint8Array([1, 2, 3]);
const now = new Date('2027-01-05T03:04:00Z');

describe('memory photo store', () => {
  it('puts, deletes (idempotently) and deletes by prefix', async () => {
    const s = createMemoryPhotoStorage();
    await s.put(displayKey('a'), bytes);
    await s.put(thumbKey('a'), bytes);
    await s.put(displayKey('b'), bytes);
    expect(await s.delete(displayKey('a'))).toEqual({ ok: true, value: undefined });
    expect(await s.delete(displayKey('a'))).toEqual({ ok: true, value: undefined });
    expect(await s.deletePrefix('photos/')).toEqual({ ok: true, value: { deleted: 2 } });
    expect(s.objects.size).toBe(0);
  });

  it('a signed URL opens; the bare address, a tampered one and an expired one do not', async () => {
    const s = createMemoryPhotoStorage();
    await s.put(displayKey('a'), bytes);
    const w = signingWindow(now);
    const signed = await s.sign(displayKey('a'), w.signingDate, w.expiresInSeconds);
    if (!signed.ok) throw new Error('sign failed');
    expect(s.open(signed.value, now)).toEqual({ ok: true, value: bytes });
    expect(s.open(signed.value.split('?')[0] ?? '', now)).toMatchObject({
      error: { code: 'NOT_SIGNED' },
    });
    expect(s.open(signed.value.replace('photos/a/', 'photos/b/'), now)).toMatchObject({
      error: { code: 'NOT_SIGNED' },
    });
    expect(s.open(signed.value, new Date(w.expiresAt.getTime() + 1))).toMatchObject({
      error: { code: 'EXPIRED' },
    });
  });

  it('gives the same URL for the same window and a new one for the next window', async () => {
    const s = createMemoryPhotoStorage();
    const sign = async (at: Date) => {
      const w = signingWindow(at);
      const r = await s.sign(thumbKey('a'), w.signingDate, w.expiresInSeconds);
      return r.ok ? r.value : '';
    };
    const a = await sign(new Date('2027-01-05T03:01:00Z'));
    expect(await sign(new Date('2027-01-05T03:09:00Z'))).toBe(a);
    expect(await sign(new Date('2027-01-05T03:10:00Z'))).not.toBe(a);
  });

  it('failure switches answer STORAGE_UNAVAILABLE, retryable; the wrapper logs photos.store_failed with the operation only', async () => {
    const s = createMemoryPhotoStorage();
    const logger = createCapturingLogger();
    const logged = withStoreLogging(s, logger);
    s.fail.put = () => true;
    s.fail.sign = () => true;
    s.fail.delete = (key) => key.endsWith('thumb.jpg');
    expect(await logged.put(displayKey('a'), bytes)).toMatchObject({
      ok: false,
      error: { code: 'STORAGE_UNAVAILABLE', retryable: true },
    });
    expect(await logged.sign(displayKey('a'), now, 900)).toMatchObject({ ok: false });
    expect(await logged.delete(thumbKey('a'))).toMatchObject({ ok: false });
    expect(await logged.delete(displayKey('a'))).toMatchObject({ ok: true });
    expect(logger.find('photos.store_failed').map((l) => l.obj.operation)).toEqual([
      'put',
      'sign',
      'delete',
    ]);
    expect(logger.find('photos.store_failed').every((l) => l.level === 'error')).toBe(true);
    expect(JSON.stringify(logger.lines)).not.toContain('photos/a');
  });

  it('the wrapper turns a thrown error into STORAGE_UNAVAILABLE', async () => {
    const logger = createCapturingLogger();
    const throwing = withStoreLogging(
      {
        put: async () => {
          throw new Error('boom');
        },
        get: async () => ({ ok: true, value: bytes }),
        delete: async () => ({ ok: true, value: undefined }),
        deletePrefix: async () => ({ ok: true, value: { deleted: 0 } }),
        sign: async () => ({ ok: true, value: 'x' }),
      },
      logger,
    );
    expect(await throwing.put('photos/x/display.jpg', bytes)).toMatchObject({
      ok: false,
      error: { code: 'STORAGE_UNAVAILABLE' },
    });
    expect(logger.find('photos.store_failed')[0]?.obj).toMatchObject({
      operation: 'put',
      errorName: 'Error',
    });
  });
});
