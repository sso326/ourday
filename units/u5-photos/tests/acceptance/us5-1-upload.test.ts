// US5.1 동의하고 사진 올리기 (FR8.1, FR8.2, FR8.3, FR8.7). Given/When/Then acceptance tests,
// written before the U5 implementation (plan Step 8, Testing Contract custom ordering).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  adminPhotos,
  errorOf,
  newUploadKey,
  registerGuest,
  startTestServer,
  uploadPhoto,
  valueOf,
  type AdminPhotos,
  type TestGuest,
  type TestServer,
  type UploadAnswer,
} from '../support/test-server';
import {
  GIF_BYTES,
  HEIC_BYTES,
  inspect,
  jpegLikeOfSize,
  jpegPhoto,
  paddedJpeg,
  paddedPng,
} from '../support/test-photos';
import { filesOf } from '../support/test-storage';

const TEN_MB = 10 * 1024 * 1024;

describe('US5.1 upload a photo with consent', () => {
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

  const pending = async () => valueOf<AdminPhotos>(await adminPhotos(server, cookie)).photos;

  it('AC5.1.1 Given no consent, When the guest uploads, Then CONSENT_REQUIRED and nothing is stored', async () => {
    const result = await uploadPhoto(server, minji, await jpegPhoto(), { consent: false });
    expect(errorOf(result)).toMatchObject({ code: 'CONSENT_REQUIRED', retryable: false });
    expect(await pending()).toEqual([]);
    expect(server.storage?.objects.size).toBe(0);
  });

  it('AC5.1.2 Given a JPEG and a PNG of exactly 10 MB, When uploaded, Then both are accepted', async () => {
    const jpeg = await paddedJpeg(TEN_MB);
    const png = await paddedPng(TEN_MB);
    expect(jpeg.length).toBe(TEN_MB);
    expect(png.length).toBe(TEN_MB);
    expect((await uploadPhoto(server, minji, jpeg)).status).toBe(200);
    expect((await uploadPhoto(server, minji, png, { type: 'image/png' })).status).toBe(200);
    expect(await pending()).toHaveLength(2);
  });

  it('AC5.1.2 Given a file of 10 MB + 1 byte, When uploaded, Then TOO_LARGE', async () => {
    const result = await uploadPhoto(server, minji, jpegLikeOfSize(TEN_MB + 1));
    expect(result.status).toBe(413);
    expect(errorOf(result)).toMatchObject({ code: 'TOO_LARGE', retryable: false });
    expect(await pending()).toEqual([]);
  });

  it('AC5.1.2 Given GIF or HEIC content (even named .jpg), When uploaded, Then INVALID_FORMAT', async () => {
    for (const bytes of [GIF_BYTES, HEIC_BYTES]) {
      const result = await uploadPhoto(server, minji, bytes, {
        filename: 'photo.jpg',
        type: 'image/jpeg',
      });
      expect(errorOf(result)).toMatchObject({ code: 'INVALID_FORMAT', retryable: false });
    }
    expect(await pending()).toEqual([]);
  });

  it('AC5.1.3 Given a large JPEG with GPS, When stored, Then a JPEG of long edge 1600 px, no photo info, and a 400 px thumbnail', async () => {
    const result = await uploadPhoto(server, minji, await jpegPhoto({ width: 2000, height: 1000 }));
    expect(result.status).toBe(200);
    const [stored] = await pending();
    if (!stored || !server.storage) throw new Error('no stored photo');
    expect({ width: stored.width, height: stored.height }).toEqual({ width: 1600, height: 800 });
    const [displayKey, thumbKey] = filesOf(stored.photoId);
    const display = server.storage.objects.get(displayKey ?? '');
    const thumb = server.storage.objects.get(thumbKey ?? '');
    if (!display || !thumb) throw new Error('files missing');
    expect(await inspect(display)).toMatchObject({
      format: 'jpeg',
      width: 1600,
      height: 800,
      hasExif: false,
    });
    expect(await inspect(thumb)).toMatchObject({
      format: 'jpeg',
      width: 400,
      height: 200,
      hasExif: false,
    });
  });

  it('AC5.1.4 Given an upload that went through but whose answer was lost, When sent again with the same uploadKey, Then one photo and alreadyUploaded', async () => {
    const photo = await jpegPhoto();
    const uploadKey = newUploadKey();
    const first = valueOf<UploadAnswer>(await uploadPhoto(server, minji, photo, { uploadKey }));
    expect(first).toEqual({ alreadyUploaded: false, myPendingCount: 1 });
    const again = valueOf<UploadAnswer>(await uploadPhoto(server, minji, photo, { uploadKey }));
    expect(again).toEqual({ alreadyUploaded: true, myPendingCount: 1 });
    expect(await pending()).toHaveLength(1);
    expect(server.storage?.objects.size).toBe(2);
  });

  it('AC5.1.5 Given five photos saved within a minute, When a sixth comes, Then RATE_LIMITED, and a minute later it is accepted', async () => {
    const photo = await jpegPhoto();
    for (let i = 0; i < 5; i += 1) {
      expect((await uploadPhoto(server, minji, photo)).status).toBe(200);
      server.clock.advance(5_000);
    }
    const sixth = await uploadPhoto(server, minji, photo);
    expect(sixth.status).toBe(429);
    expect(errorOf(sixth)).toMatchObject({ code: 'RATE_LIMITED', retryable: true });
    server.clock.advance(60_000);
    expect((await uploadPhoto(server, minji, photo)).status).toBe(200);
    expect(await pending()).toHaveLength(6);
  });
});
