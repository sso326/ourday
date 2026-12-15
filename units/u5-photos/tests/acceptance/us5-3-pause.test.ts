// US5.3 새 사진 받기를 잠시 멈추기 (FR8.6). Given/When/Then acceptance tests,
// written before the U5 implementation (plan Step 8, Testing Contract custom ordering).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  adminPhotos,
  errorOf,
  registerGuest,
  setUploads,
  startTestServer,
  uploadPhoto,
  valueOf,
  type AdminPhotos,
  type TestGuest,
  type TestServer,
} from '../support/test-server';
import { jpegPhoto } from '../support/test-photos';
import { connectReady, isType } from '../support/ws-client';

describe('US5.3 pause new photos', () => {
  let server: TestServer;
  let minji: TestGuest;
  let cookie: string;
  beforeEach(async () => {
    server = await startTestServer();
    minji = await registerGuest(server, '민지');
    ({ cookie } = await adminCookie(server));
  });
  afterEach(async () => {
    await server.close();
  });

  it('AC5.3.1 Given guests in the garden, When an admin pauses uploads, Then photoUploadsOpen is false and guests are told', async () => {
    const watcher = await connectReady(server, minji.cookie);
    try {
      const paused = await setUploads(server, cookie, false);
      expect(paused.status).toBe(200);
      const changed = await watcher.waitFor(isType('gardenStateChanged'));
      expect(changed.payload).toMatchObject({ photoUploadsOpen: false });
      expect(valueOf<AdminPhotos>(await adminPhotos(server, cookie)).uploadsOpen).toBe(false);
    } finally {
      await watcher.close();
    }
  });

  it('AC5.3.2 Given uploads are paused, When a guest uploads, Then UPLOADS_CLOSED and nothing is stored; photos saved before stay pending', async () => {
    const photo = await jpegPhoto();
    expect((await uploadPhoto(server, minji, photo)).status).toBe(200);
    await setUploads(server, cookie, false);
    const refused = await uploadPhoto(server, minji, photo);
    expect(errorOf(refused)).toMatchObject({ code: 'UPLOADS_CLOSED', retryable: false });
    const list = valueOf<AdminPhotos>(await adminPhotos(server, cookie));
    expect(list.counts.pending).toBe(1);
    expect(server.storage?.objects.size).toBe(2);
  });

  it('AC5.3.3 Given uploads were paused, When opened again, Then the next upload is accepted', async () => {
    const photo = await jpegPhoto();
    await setUploads(server, cookie, false);
    expect(errorOf(await uploadPhoto(server, minji, photo))?.code).toBe('UPLOADS_CLOSED');
    await setUploads(server, cookie, true);
    expect((await uploadPhoto(server, minji, photo)).status).toBe(200);
  });
});
