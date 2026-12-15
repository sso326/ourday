// Upload service: BR1.4 order, BR2.1 to BR2.7 (plan Step 13).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { err, type Result } from '@contracts/common';
import type { UploadRequest } from '../../server/records/upload-service';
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
    // The read deadline timer is cancelled on the error path too.
    expect(h.timers.size).toBe(0);
  });
});

/**
 * A file read that never finishes by itself (a stalled body): it answers only when the
 * read deadline aborts it, or when the test calls `finish` (a late arrival).
 */
function stalledRead(receivedBytes = 4096) {
  let started = false;
  let aborted = false;
  let finish: (result: Result<Uint8Array>) => void = () => undefined;
  const overrides: Partial<UploadRequest> = {
    readFile: (signal) =>
      new Promise<Result<Uint8Array>>((resolve) => {
        started = true;
        finish = resolve;
        signal.addEventListener('abort', () => {
          aborted = true;
          resolve(err('UPLOAD_BUSY', 'stopped at the deadline', true));
        });
      }),
    receivedBytes: () => receivedBytes,
  };
  return {
    overrides,
    started: () => started,
    aborted: () => aborted,
    finish: (result: Result<Uint8Array>) => finish(result),
  };
}

describe('upload service: 60-second file read deadline (BR2.7)', () => {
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

  it('a stalled body hits the deadline: UPLOAD_BUSY, read aborted, slot freed, nothing stored', async () => {
    const stall = stalledRead(12_345);
    const pending = h.upload.upload(h.request('g1', photo, stall.overrides));
    await until(() => stall.started());
    expect(h.slots.inUse()).toBe(1);
    h.timers.fire(59_999);
    expect(stall.aborted()).toBe(false);
    h.timers.fire(1);
    expect(await pending).toMatchObject({
      ok: false,
      error: { code: 'UPLOAD_BUSY', retryable: true },
    });
    expect(stall.aborted()).toBe(true);
    expect(h.slots.inUse()).toBe(0);
    expect(h.storage.objects.size).toBe(0);
    expect(await rows()).toBe(0);
    expect(h.logger.find('photos.upload_rejected')).toEqual([]);
  });

  it('logs photos.read_timeout at warn with the received byte count only', async () => {
    const stall = stalledRead(777);
    const pending = h.upload.upload(h.request('g1', photo, stall.overrides));
    await until(() => stall.started());
    h.timers.fire(60_000);
    await pending;
    const lines = h.logger.find('photos.read_timeout');
    expect(lines).toHaveLength(1);
    expect(lines[0]?.level).toBe('warn');
    expect(lines[0]?.obj).toEqual({ event: 'photos.read_timeout', receivedBytes: 777 });
    const text = h.logger.text();
    expect(text).not.toContain('민지');
    expect(text).not.toContain('memory://');
    expect(text).not.toContain('g1');
  });

  it('the freed slot goes to the next upload: two stalled uploads time out and the waiter gets in', async () => {
    for (const g of ['a', 'b', 'c']) h.guests.known.set(g, g);
    const stallA = stalledRead();
    const stallB = stalledRead();
    const a = h.upload.upload(h.request('a', photo, stallA.overrides));
    const b = h.upload.upload(h.request('b', photo, stallB.overrides));
    await until(() => stallA.started() && stallB.started());
    expect(h.slots.inUse()).toBe(2);
    // 55 s later a third guest comes and waits (its 10 s wait would end at 65 s).
    h.clock.advance(55_000);
    const c = h.upload.upload(h.request('c', photo));
    await until(() => h.slots.waiting() === 1);
    // At 60 s both stalled reads hit the deadline; a slot passes straight to c.
    h.timers.fire(5_000);
    for (const r of await Promise.all([a, b]))
      expect(r).toMatchObject({ ok: false, error: { code: 'UPLOAD_BUSY' } });
    expect(await c).toEqual({ ok: true, value: { alreadyUploaded: false, myPendingCount: 1 } });
    expect(h.slots.inUse()).toBe(0);
    expect(h.logger.find('photos.read_timeout')).toHaveLength(2);
    expect(h.logger.find('photos.busy')).toEqual([]);
  });

  it('a file that arrives after the deadline is dropped: nothing stored', async () => {
    let started = false;
    let finish: (r: Result<Uint8Array>) => void = () => undefined;
    const late: Partial<UploadRequest> = {
      readFile: () =>
        new Promise<Result<Uint8Array>>((resolve) => {
          started = true;
          finish = resolve;
        }),
    };
    const pending = h.upload.upload(h.request('g1', photo, late));
    await until(() => started);
    h.timers.fire(60_000);
    expect(await pending).toMatchObject({ ok: false, error: { code: 'UPLOAD_BUSY' } });
    finish({ ok: true, value: photo });
    // A normal upload after it runs through the same guest queue, so the late file had its chance.
    expect((await h.upload.upload(h.request('g1', photo))).ok).toBe(true);
    expect(await rows()).toBe(1);
    expect(h.storage.objects.size).toBe(2);
  });

  it('timeouts do not count toward 5 per minute (BR2.3)', async () => {
    for (let i = 0; i < 3; i += 1) {
      const stall = stalledRead();
      const pending = h.upload.upload(h.request('g1', photo, stall.overrides));
      await until(() => stall.started());
      h.timers.fire(60_000);
      expect((await pending).ok).toBe(false);
    }
    for (let i = 0; i < 5; i += 1)
      expect((await h.upload.upload(h.request('g1', photo))).ok).toBe(true);
    expect(await h.upload.upload(h.request('g1', photo))).toMatchObject({
      ok: false,
      error: { code: 'RATE_LIMITED' },
    });
  });

  it('a normal upload is unaffected and leaves no deadline timer behind', async () => {
    expect((await h.upload.upload(h.request('g1', photo))).ok).toBe(true);
    expect(h.timers.size).toBe(0);
    expect(h.logger.find('photos.read_timeout')).toEqual([]);
  });
});
