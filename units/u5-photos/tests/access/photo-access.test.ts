// Access control of the U5 guest and admin APIs (FR10.2, FR11.2, AC5.2.1, AC5.2.3; plan Step 14).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  adminPhotos,
  call,
  errorCodeOf,
  OTHER_ORIGIN,
  readPhotos,
  registerGuest,
  reviewPhoto,
  setMode,
  setUploads,
  startTestServer,
  u5Of,
  uploadPhoto,
  valueOf,
  type AdminPhotos,
  type TestGuest,
  type TestServer,
} from '../support/test-server';
import { jpegPhoto } from '../support/test-photos';

describe('guest API access', () => {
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

  it('refuses both routes without a guest cookie (NO_CREDENTIAL, 401)', async () => {
    const read = await call(server, 'GET', '/api/photos');
    const upload = await uploadPhoto(server, null, photo);
    for (const answer of [read, upload]) {
      expect(answer.status).toBe(401);
      expect(errorCodeOf(answer)).toBe('NO_CREDENTIAL');
      expect(answer.headers['cache-control']).toBe('no-store');
    }
  });

  it('refuses a revoked guest credential', async () => {
    await server.composed.u1.identity.revokeCredentials(minji.guestId);
    expect(errorCodeOf(await readPhotos(server, minji))).toBe('CREDENTIAL_REVOKED');
    expect(errorCodeOf(await uploadPhoto(server, minji, photo))).toBe('CREDENTIAL_REVOKED');
  });

  it('refuses an upload from another origin or with no Origin (FORBIDDEN_ORIGIN), storing nothing', async () => {
    for (const origin of [OTHER_ORIGIN, null]) {
      const answer = await uploadPhoto(server, minji, photo, { origin });
      expect(answer.status).toBe(403);
      expect(errorCodeOf(answer)).toBe('FORBIDDEN_ORIGIN');
    }
    expect(server.storage?.objects.size).toBe(0);
  });

  it('refuses uploads in Memory Garden with MODE_CLOSED (FR10.2)', async () => {
    // The day after the wedding (Korea time), so normal -> memory is allowed (U3 BR2.4).
    const later = await startTestServer({ clockStart: '2027-02-28T03:00:00.000Z' });
    try {
      const guest = await registerGuest(later, '하늘');
      const { cookie } = await adminCookie(later);
      await setMode(later, cookie, 'memory');
      const answer = await uploadPhoto(later, guest, photo);
      expect(answer.status).toBe(409);
      expect(errorCodeOf(answer)).toBe('MODE_CLOSED');
      // Reading the approved collection still works in Memory Garden.
      expect((await readPhotos(later, guest)).status).toBe(200);
    } finally {
      await later.close();
    }
  });

  it("stores the photo as the caller's own, whatever guestId the body carries", async () => {
    const junho = await registerGuest(server, '준호');
    const answer = await uploadPhoto(server, minji, photo, {
      parts: [
        { kind: 'field', name: 'uploadKey', value: 'key-own-0123456789abcdef' },
        { kind: 'field', name: 'consent', value: 'true' },
        { kind: 'file', bytes: photo, name: 'file' },
      ],
    });
    expect(answer.status).toBe(200);
    // A guestId field cannot even be sent: only uploadKey and consent are read.
    const sneaky = await uploadPhoto(server, minji, photo, {
      parts: [
        { kind: 'field', name: 'guestId', value: junho.guestId },
        { kind: 'field', name: 'uploadKey', value: 'key-sneak-0123456789abcd' },
        { kind: 'file', bytes: photo },
      ],
    });
    expect(errorCodeOf(sneaky)).toBe('INVALID_INPUT');
    const owners = await server.db.query<{ guest_id: string }>('SELECT guest_id FROM photo');
    expect(owners.rows.map((r) => r.guest_id)).toEqual([minji.guestId]);
  });

  it('pending and rejected photos are in no guest answer (AC5.2.1, AC5.2.3)', async () => {
    const { cookie } = await adminCookie(server);
    const upload = await uploadPhoto(server, minji, photo);
    await uploadPhoto(server, minji, photo);
    const ids = valueOf<AdminPhotos>(await adminPhotos(server, cookie)).photos.map(
      (p) => p.photoId,
    );
    const [pendingId = '', rejectedId = ''] = ids;
    await reviewPhoto(server, cookie, rejectedId, 'rejected');
    const junho = await registerGuest(server, '준호');
    const answers = [
      upload.text,
      (await readPhotos(server, minji)).text,
      (await readPhotos(server, junho)).text,
      JSON.stringify(await u5Of(server).photosRead.listApprovedPhotos()),
    ];
    for (const text of answers) {
      expect(text).not.toContain(pendingId);
      expect(text).not.toContain(rejectedId);
      expect(text).not.toContain('memory://');
    }
  });
});

describe('admin API access', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  const routes = (cookie: string | null) => [
    call(server, 'GET', '/admin/api/photos', { cookie }),
    call(server, 'POST', '/admin/api/photos/some-photo/review', {
      cookie,
      body: { to: 'approved' },
    }),
    call(server, 'POST', '/admin/api/photos/uploads', { cookie, body: { open: false } }),
  ];

  it('refuses a guest cookie and no login with NOT_ADMIN', async () => {
    const minji = await registerGuest(server, '민지');
    for (const answer of [
      ...(await Promise.all(routes(minji.cookie))),
      ...(await Promise.all(routes(null))),
    ]) {
      expect(answer.status).toBe(403);
      expect(errorCodeOf(answer)).toBe('NOT_ADMIN');
    }
  });

  it('refuses an admin session older than 60 days with SESSION_EXPIRED', async () => {
    const { cookie } = await adminCookie(server);
    server.clock.advance(61 * 24 * 60 * 60 * 1000);
    for (const answer of await Promise.all(routes(cookie)))
      expect(errorCodeOf(answer)).toBe('SESSION_EXPIRED');
  });

  it('refuses admin writes from another origin, after the admin check passed; reads need no origin', async () => {
    const { cookie } = await adminCookie(server);
    const review = await call(server, 'POST', '/admin/api/photos/x/review', {
      cookie,
      origin: OTHER_ORIGIN,
      body: { to: 'approved' },
    });
    const toggle = await call(server, 'POST', '/admin/api/photos/uploads', {
      cookie,
      origin: null,
      body: { open: false },
    });
    expect(errorCodeOf(review)).toBe('FORBIDDEN_ORIGIN');
    expect(errorCodeOf(toggle)).toBe('FORBIDDEN_ORIGIN');
    expect((await call(server, 'GET', '/admin/api/photos', { cookie, origin: null })).status).toBe(
      200,
    );
    // The switch did not move.
    const state = await server.composed.u3.gardenState.getGardenState();
    expect(state.ok && state.value.photoUploadsOpen).toBe(true);
    expect((await setUploads(server, cookie, false)).status).toBe(200);
  });
});
