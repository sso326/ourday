// Upload service: BR1.4 order, BR2.1 to BR2.7 (plan Step 13).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { err } from '@contracts/common';
import { createHarness, until, uploadKey, type Harness } from '../support/service-harness';
import { holdPuts, storedKeys } from '../support/test-storage';
import { GIF_BYTES, jpegPhoto } from '../support/test-photos';

describe('upload service', () => {
  let h: Harness;
  let photo: Buffer;
  beforeEach(async () => {
    h = await createHarness();
    photo = await jpegPhoto();
  });
  afterEach(async () => {
    await h.close();
  });

  const rows = async () =>
    (await h.db.query<{ n: number }>('SELECT count(*)::int AS n FROM photo')).rows[0]?.n;

  it('saves a photo: two files, one pending record, answer without photoId or status', async () => {
    const answer = await h.upload.upload(h.request('g1', photo));
    expect(answer).toEqual({ ok: true, value: { alreadyUploaded: false, myPendingCount: 1 } });
    expect(storedKeys(h.storage)).toEqual([
      'photos/photo-1/display.jpg',
      'photos/photo-1/thumb.jpg',
    ]);
    expect(await rows()).toBe(1);
    expect(h.logger.find('photos.uploaded')[0]?.obj).toMatchObject({
      photoId: 'photo-1',
      guestId: 'g1',
      alreadyUploaded: false,
    });
  });

  it('checks in BR1.4 order and stops at the first refusal, never reading the file', async () => {
    const cases: Array<[() => void, string]> = [
      [() => (h.garden = { ...h.garden, mode: 'memory' }), 'MODE_CLOSED'],
      [
        () => (h.garden = { ...h.garden, mode: 'normal', photoUploadsOpen: false }),
        'UPLOADS_CLOSED',
      ],
    ];
    for (const [setUp, code] of cases) {
      setUp();
      // Consent missing too: the earlier check wins.
      expect(await h.upload.upload(h.request('g1', photo, { consent: false }))).toMatchObject({
        ok: false,
        error: { code },
      });
    }
    h.garden = { ...h.garden, photoUploadsOpen: true };
    expect(await h.upload.upload(h.request('g1', photo, { consent: false }))).toMatchObject({
      ok: false,
      error: { code: 'CONSENT_REQUIRED' },
    });
    expect(h.fileReads).toBe(0);
    expect(h.logger.find('photos.upload_rejected').map((l) => l.obj.code)).toEqual([
      'MODE_CLOSED',
      'UPLOADS_CLOSED',
      'CONSENT_REQUIRED',
    ]);
  });

  it('the same uploadKey sent again answers alreadyUploaded before any other check, even when paused', async () => {
    const key = uploadKey();
    await h.upload.upload(h.request('g1', photo, { uploadKey: key }));
    h.garden = { ...h.garden, photoUploadsOpen: false };
    const again = await h.upload.upload(h.request('g1', photo, { uploadKey: key }));
    expect(again).toEqual({ ok: true, value: { alreadyUploaded: true, myPendingCount: 1 } });
    expect(await rows()).toBe(1);
    expect(h.fileReads).toBe(1);
  });

  it('two requests with the same uploadKey at once leave one photo', async () => {
    const key = uploadKey();
    const answers = await Promise.all([
      h.upload.upload(h.request('g1', photo, { uploadKey: key })),
      h.upload.upload(h.request('g1', photo, { uploadKey: key })),
    ]);
    expect(answers.map((a) => a.ok && a.value.alreadyUploaded).sort()).toEqual([false, true]);
    expect(await rows()).toBe(1);
    expect(h.storage.objects.size).toBe(2);
  });

  it('a rejected photo uploaded again with its key gets the same answer, no photoId or status', async () => {
    const key = uploadKey();
    await h.upload.upload(h.request('g1', photo, { uploadKey: key }));
    await h.review.review('admin-1', 'photo-1', 'rejected');
    const again = await h.upload.upload(h.request('g1', photo, { uploadKey: key }));
    expect(again).toEqual({ ok: true, value: { alreadyUploaded: true, myPendingCount: 0 } });
    expect(JSON.stringify(again)).not.toContain('photo-1');
    expect(JSON.stringify(again)).not.toContain('rejected');
  });

  it('refuses GIF content and passes on file errors from the route', async () => {
    expect(await h.upload.upload(h.request('g1', GIF_BYTES))).toMatchObject({
      ok: false,
      error: { code: 'INVALID_FORMAT' },
    });
    const tooLarge = h.request('g1', photo, { readFile: async () => err('TOO_LARGE', 'test') });
    expect(await h.upload.upload(tooLarge)).toMatchObject({
      ok: false,
      error: { code: 'TOO_LARGE' },
    });
    expect(h.storage.objects.size).toBe(0);
  });

  it('a failed store writes no record; a failed second file deletes the first', async () => {
    h.storage.fail.put = (key) => key.endsWith('thumb.jpg');
    expect(await h.upload.upload(h.request('g1', photo))).toMatchObject({
      ok: false,
      error: { code: 'STORAGE_UNAVAILABLE', retryable: true },
    });
    expect(h.storage.objects.size).toBe(0);
    expect(await rows()).toBe(0);
    expect(h.logger.find('photos.store_failed')[0]?.obj).toMatchObject({ operation: 'put' });
  });

  it('a failed record write deletes both files; a failed delete is logged as photos.orphan_file', async () => {
    await h.db.query("ALTER TABLE photo ADD CONSTRAINT test_block CHECK (guest_id <> 'g2')");
    expect(await h.upload.upload(h.request('g2', photo))).toMatchObject({
      ok: false,
      error: { code: 'INTERNAL' },
    });
    expect(h.storage.objects.size).toBe(0);

    h.storage.fail.delete = (key) => key.endsWith('thumb.jpg');
    await h.upload.upload(h.request('g2', photo));
    expect(storedKeys(h.storage)).toEqual(['photos/photo-2/thumb.jpg']);
    expect(h.logger.find('photos.orphan_file').map((l) => l.obj.objectKey)).toEqual([
      'photos/photo-2/thumb.jpg',
    ]);
  });

  it('a guest deleted while the photo was processed leaves no record and no file (CREDENTIAL_REVOKED)', async () => {
    const hold = holdPuts(h.storage);
    const pending = h.upload.upload(h.request('g1', photo));
    await until(() => hold.waiting() === 1);
    h.guests.known.delete('g1');
    hold.release();
    expect(await pending).toMatchObject({ ok: false, error: { code: 'CREDENTIAL_REVOKED' } });
    expect(h.storage.objects.size).toBe(0);
    expect(await rows()).toBe(0);
  });

  it('5 per minute: the 6th is RATE_LIMITED; failed saves do not count', async () => {
    h.storage.fail.put = () => true;
    for (let i = 0; i < 3; i += 1) await h.upload.upload(h.request('g1', photo));
    h.storage.fail.put = undefined;
    for (let i = 0; i < 5; i += 1)
      expect((await h.upload.upload(h.request('g1', photo))).ok).toBe(true);
    expect(await h.upload.upload(h.request('g1', photo))).toMatchObject({
      ok: false,
      error: { code: 'RATE_LIMITED', retryable: true },
    });
    h.clock.advance(60_000);
    expect((await h.upload.upload(h.request('g1', photo))).ok).toBe(true);
  });

  it('slots: 2 in use and 2 waiting means the next is UPLOAD_BUSY without reading its file; a waiter gives up after 10 s', async () => {
    const hold = holdPuts(h.storage);
    const guests = ['a', 'b', 'c', 'd', 'e'];
    for (const g of guests) h.guests.known.set(g, g);
    const first = [h.upload.upload(h.request('a', photo)), h.upload.upload(h.request('b', photo))];
    await until(() => hold.waiting() === 2);
    const waiting = [
      h.upload.upload(h.request('c', photo)),
      h.upload.upload(h.request('d', photo)),
    ];
    await until(() => h.slots.waiting() === 2);
    const readsBefore = h.fileReads;
    expect(await h.upload.upload(h.request('e', photo))).toMatchObject({
      ok: false,
      error: { code: 'UPLOAD_BUSY', retryable: true },
    });
    expect(h.fileReads).toBe(readsBefore);

    h.timers.fire(10_000);
    for (const w of await Promise.all(waiting))
      expect(w).toMatchObject({ ok: false, error: { code: 'UPLOAD_BUSY' } });
    expect(h.logger.find('photos.busy').map((l) => l.obj.waitedMs)).toEqual([0, 10_000, 10_000]);
    hold.release();
    for (const r of await Promise.all(first)) expect(r.ok).toBe(true);
    expect(h.slots.inUse()).toBe(0);
  });

  it('logs no nickname, file name or URL', async () => {
    await h.upload.upload(h.request('g1', photo));
    await h.upload.upload(h.request('g1', photo, { consent: false }));
    const text = h.logger.text();
    expect(text).not.toContain('민지');
    expect(text).not.toContain('memory://');
    expect(text).not.toContain('.jpg"');
  });

  it('turns an unexpected throw into INTERNAL', async () => {
    const throwing = h.request('g1', photo, {
      readFile: async () => {
        throw new Error('stream broke');
      },
    });
    expect(await h.upload.upload(throwing)).toMatchObject({
      ok: false,
      error: { code: 'INTERNAL', retryable: true },
    });
    expect(h.slots.inUse()).toBe(0);
  });
});
