// C7 deletion step at the service level (plan Step 13).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, until, type Harness } from '../support/service-harness';
import { holdPuts, storedKeys } from '../support/test-storage';
import { jpegPhoto } from '../support/test-photos';

describe('deletion step', () => {
  let h: Harness;
  let photo: Buffer;
  beforeEach(async () => {
    h = await createHarness();
    photo = await jpegPhoto();
  });
  afterEach(async () => {
    await h.close();
  });

  it('waits for the guest upload in progress, then removes its record and files too', async () => {
    const hold = holdPuts(h.storage);
    const upload = h.upload.upload(h.request('g1', photo));
    await until(() => hold.waiting() === 1);
    const deletion = h.deletion.deleteOne('g1');
    let deletionDone = false;
    void deletion.then(() => (deletionDone = true));
    await new Promise((r) => setTimeout(r, 20));
    expect(deletionDone).toBe(false);
    hold.release();
    expect((await upload).ok).toBe(true);
    expect(await deletion).toEqual({ ok: true, value: { removed: 1 } });
    expect(h.storage.objects.size).toBe(0);
  });

  it('forgets the guest 1-minute upload times', async () => {
    for (let i = 0; i < 5; i += 1) await h.upload.upload(h.request('g1', photo));
    expect(h.limit.allows('g1', h.clock.monotonicMs())).toBe(false);
    await h.deletion.deleteOne('g1');
    expect(h.limit.allows('g1', h.clock.monotonicMs())).toBe(true);
  });

  it('a mid-way failure stops; a rerun finishes the rest', async () => {
    await h.upload.upload(h.request('g1', photo));
    await h.upload.upload(h.request('g1', photo));
    h.storage.fail.delete = (key) => key === 'photos/photo-2/display.jpg';
    expect(await h.deletion.deleteOne('g1')).toMatchObject({
      ok: false,
      error: { code: 'STORAGE_UNAVAILABLE' },
    });
    expect(storedKeys(h.storage)).toEqual([
      'photos/photo-2/display.jpg',
      'photos/photo-2/thumb.jpg',
    ]);
    h.storage.fail.delete = undefined;
    expect(await h.deletion.deleteOne('g1')).toEqual({ ok: true, value: { removed: 1 } });
  });

  it('deleteAll empties photos/ (orphans too), the records and the upload times; a list failure stops it', async () => {
    await h.upload.upload(h.request('g1', photo));
    await h.storage.put('photos/orphan/display.jpg', new Uint8Array([1]));
    h.storage.fail.list = () => true;
    expect(await h.deletion.deleteAll()).toMatchObject({
      ok: false,
      error: { code: 'STORAGE_UNAVAILABLE' },
    });
    h.storage.fail.list = undefined;
    expect(await h.deletion.deleteAll()).toEqual({ ok: true, value: { removed: 1 } });
    expect(h.storage.objects.size).toBe(0);
    expect(h.limit.count('g1', h.clock.monotonicMs())).toBe(0);
  });

  it('C9 countPhotosByGuest and the record-count registration answer from the records', async () => {
    await h.upload.upload(h.request('g1', photo));
    expect(await h.photosRead.countPhotosByGuest(['g1', 'g2'])).toEqual({
      ok: true,
      value: { g1: 1, g2: 0 },
    });
  });
});
