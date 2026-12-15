// U5 off inside the real apps/web composition (no photo store configured, plan Step 15):
// the server starts and the garden runs; photo requests check the guest or admin and the
// origin first, then answer STORAGE_UNAVAILABLE; C9 listing is STORAGE_UNAVAILABLE; the
// deletion step refuses a records-only deletion when the guest has photos.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  adminCookie,
  call,
  deleteGuest,
  errorCodeOf,
  readPhotos,
  registerGuest,
  startTestServer,
  u5Of,
  uploadPhoto,
  valueOf,
  OTHER_ORIGIN,
  type TestServer,
} from '../support/test-server';
import { jpegPhoto } from '../support/test-photos';
import { connectReady, isType } from '../support/ws-client';

describe('the composed server with U5 off (no photo store)', () => {
  let server: TestServer;
  let cookie: string;
  beforeAll(async () => {
    // U3 allows two admin accounts: no opener account, one admin for the whole file.
    server = await startTestServer({ storage: null, uploadsOpen: false });
    ({ cookie } = await adminCookie(server));
  });
  afterAll(async () => {
    await server.close();
  });

  it('starts with U5 off, logs photos.storage_unconfigured at error level, and still registers the step', () => {
    expect(u5Of(server).photos).toBe('off');
    const line = server.logger.find('photos.storage_unconfigured')[0];
    expect(line?.level).toBe('error');
    const steps = server.logger.find('deletion.steps_registered')[0];
    expect(steps?.obj.steps).toContain('photos.photos');
  });

  it('lets a guest into the garden as usual', async () => {
    const minji = await registerGuest(server, '민지');
    const client = await connectReady(server, minji.cookie);
    expect(client.messages.some(isType('sessionReady'))).toBe(true);
    await client.close();
  });

  it('answers photo requests 503 STORAGE_UNAVAILABLE only after the guest, admin and origin checks', async () => {
    const minji = await registerGuest(server, '하늘');
    const photo = await jpegPhoto();
    expect((await call(server, 'GET', '/api/photos')).status).toBe(401);
    expect(errorCodeOf(await uploadPhoto(server, minji, photo, { origin: OTHER_ORIGIN }))).toBe(
      'FORBIDDEN_ORIGIN',
    );
    for (const answer of [
      await readPhotos(server, minji),
      await uploadPhoto(server, minji, photo),
    ]) {
      expect(answer.status).toBe(503);
      expect(errorCodeOf(answer)).toBe('STORAGE_UNAVAILABLE');
    }
    expect(errorCodeOf(await call(server, 'GET', '/admin/api/photos'))).toBe('NOT_ADMIN');
    expect(errorCodeOf(await call(server, 'GET', '/admin/api/photos', { cookie }))).toBe(
      'STORAGE_UNAVAILABLE',
    );
  });

  it('C9 listing is STORAGE_UNAVAILABLE; counting still answers', async () => {
    expect(await u5Of(server).photosRead.listApprovedPhotos()).toMatchObject({
      ok: false,
      error: { code: 'STORAGE_UNAVAILABLE', retryable: true },
    });
    expect(await u5Of(server).photosRead.countPhotosByGuest(['x'])).toEqual({
      ok: true,
      value: { x: 0 },
    });
  });

  it('the deletion step: removed 0 for a guest with no photos, refused for a guest with photo records', async () => {
    const minji = await registerGuest(server, '서연');
    const done = valueOf<{ stepsDone: string[] }>(await deleteGuest(server, cookie, minji.guestId));
    expect(done.stepsDone).toContain('photos.photos');

    const junho = await registerGuest(server, '준호');
    // A record left from when the store was configured.
    await server.db.query(
      `INSERT INTO photo (photo_id, guest_id, upload_key, consented_at, uploaded_at, width, height, byte_size)
       VALUES ('left-1', $1, 'left-upload-key-0001', now(), now(), 10, 10, 1)`,
      [junho.guestId],
    );
    expect(await u5Of(server).deletionStep.deleteOne(junho.guestId)).toMatchObject({
      ok: false,
      error: { code: 'STORAGE_UNAVAILABLE' },
    });
    expect(await u5Of(server).deletionStep.deleteAll()).toMatchObject({ ok: false });
    const left = await server.db.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM photo WHERE photo_id = 'left-1'",
    );
    expect(left.rows[0]?.n).toBe(1);
  });
});
