// U5 routes: answer shapes, multipart limits and order, input errors (plan Step 14).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  adminPhotos,
  call,
  errorCodeOf,
  readPhotos,
  registerGuest,
  reviewPhoto,
  sendHttp,
  startTestServer,
  TEST_ORIGIN,
  uploadAndFindId,
  uploadPhoto,
  valueOf,
  type AdminPhotos,
  type TestGuest,
  type TestServer,
} from '../support/test-server';
import { jpegLikeOfSize, jpegPhoto } from '../support/test-photos';

const TEN_MB = 10 * 1024 * 1024;

describe('U5 routes', () => {
  let server: TestServer;
  let minji: TestGuest;
  let photo: Buffer;
  beforeEach(async () => {
    server = await startTestServer();
    minji = await registerGuest(server, '민지');
    photo = await jpegPhoto();
  });
  afterEach(async () => {
    await server.close();
  });

  it('answers the Result shape with no-store on reads and uploads', async () => {
    const read = await readPhotos(server, minji);
    expect(read.status).toBe(200);
    expect(read.json).toEqual({ ok: true, value: { photos: [], myPendingCount: 0, mySubmissions: [] } });
    expect(read.headers['cache-control']).toBe('no-store');
    const upload = await uploadPhoto(server, minji, photo);
    expect(upload.json).toEqual({ ok: true, value: { alreadyUploaded: false, myPendingCount: 1 } });
    expect(upload.headers['cache-control']).toBe('no-store');
  });

  it('refuses a 10 MB + 1 byte file with TOO_LARGE (413) and stores nothing', async () => {
    const answer = await uploadPhoto(server, minji, jpegLikeOfSize(TEN_MB + 1));
    expect(answer.status).toBe(413);
    expect(errorCodeOf(answer)).toBe('TOO_LARGE');
    expect(server.storage?.objects.size).toBe(0);
  });

  it('refuses a body announced above 10.5 MB before reading it (TOO_LARGE)', async () => {
    const big = jpegLikeOfSize(TEN_MB + 600 * 1024);
    const answer = await uploadPhoto(server, minji, big);
    expect(answer.status).toBe(413);
    expect(errorCodeOf(answer)).toBe('TOO_LARGE');
  });

  it('refuses two files (INVALID_INPUT) and stores nothing', async () => {
    const answer = await uploadPhoto(server, minji, photo, {
      parts: [
        { kind: 'field', name: 'uploadKey', value: 'key-two-files-0123456789' },
        { kind: 'field', name: 'consent', value: 'true' },
        { kind: 'file', bytes: photo },
        { kind: 'file', bytes: photo, name: 'file2' },
      ],
    });
    expect(errorCodeOf(answer)).toBe('INVALID_INPUT');
    expect(server.storage?.objects.size).toBe(0);
  });

  it('refuses fields after the file, a missing field and a bad uploadKey (INVALID_INPUT)', async () => {
    const cases = [
      [
        { kind: 'file', bytes: photo },
        { kind: 'field', name: 'uploadKey', value: 'key-late-0123456789abcd' },
        { kind: 'field', name: 'consent', value: 'true' },
      ],
      [
        { kind: 'field', name: 'uploadKey', value: 'key-noconsent-012345678' },
        { kind: 'file', bytes: photo },
      ],
      [
        { kind: 'field', name: 'uploadKey', value: 'short' },
        { kind: 'field', name: 'consent', value: 'true' },
        { kind: 'file', bytes: photo },
      ],
    ] as const;
    for (const parts of cases) {
      const answer = await uploadPhoto(server, minji, photo, { parts });
      expect(answer.status).toBe(400);
      expect(errorCodeOf(answer)).toBe('INVALID_INPUT');
    }
  });

  it('a consent field other than "true" is CONSENT_REQUIRED', async () => {
    for (const value of ['false', 'yes', '']) {
      const answer = await uploadPhoto(server, minji, photo, {
        parts: [
          { kind: 'field', name: 'uploadKey', value: `key-consent-${value || 'blank'}-0123456789` },
          { kind: 'field', name: 'consent', value },
          { kind: 'file', bytes: photo },
        ],
      });
      expect(errorCodeOf(answer)).toBe('CONSENT_REQUIRED');
    }
  });

  it('refuses a JSON upload (INVALID_INPUT)', async () => {
    const answer = await sendHttp(`${server.baseUrl}/api/photos`, {
      method: 'POST',
      headers: { cookie: minji.cookie, origin: TEST_ORIGIN, 'content-type': 'application/json' },
      body: '{"file":"x"}',
    });
    expect(errorCodeOf(answer)).toBe('INVALID_INPUT');
  });

  it('admin: unknown photoId is NOT_FOUND, a bad "to" or status or open is INVALID_INPUT', async () => {
    const { cookie } = await adminCookie(server);
    const id = await uploadAndFindId(server, minji, cookie, photo);
    expect(errorCodeOf(await reviewPhoto(server, cookie, 'no-such-photo', 'approved'))).toBe(
      'NOT_FOUND',
    );
    expect(errorCodeOf(await reviewPhoto(server, cookie, id, 'pending'))).toBe('INVALID_INPUT');
    expect(
      errorCodeOf(
        await call(server, 'POST', `/admin/api/photos/${id}/review`, { cookie, body: {} }),
      ),
    ).toBe('INVALID_INPUT');
    expect(
      errorCodeOf(await call(server, 'GET', '/admin/api/photos?status=hidden', { cookie })),
    ).toBe('INVALID_INPUT');
    expect(
      errorCodeOf(
        await call(server, 'POST', '/admin/api/photos/uploads', { cookie, body: { open: 'no' } }),
      ),
    ).toBe('INVALID_INPUT');
  });

  it('admin: the list answers counts, photos with sizes and both URLs, and uploadsOpen; review answers the new status', async () => {
    const { cookie } = await adminCookie(server);
    const id = await uploadAndFindId(server, minji, cookie, photo);
    const list = valueOf<AdminPhotos>(await adminPhotos(server, cookie));
    expect(list.counts).toEqual({ pending: 1, approved: 0, rejected: 0 });
    expect(list.uploadsOpen).toBe(true);
    expect(list.photos[0]).toMatchObject({
      photoId: id,
      nickname: '민지',
      status: 'pending',
      reviewedAt: null,
    });
    expect(list.photos[0]?.thumbUrl).toContain('thumb.jpg');
    expect(valueOf(await reviewPhoto(server, cookie, id, 'approved'))).toEqual({
      photoId: id,
      status: 'approved',
      changed: true,
    });
    expect(valueOf(await reviewPhoto(server, cookie, id, 'approved'))).toEqual({
      photoId: id,
      status: 'approved',
      changed: false,
    });
  });
});
