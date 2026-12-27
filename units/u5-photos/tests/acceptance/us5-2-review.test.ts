// US5.2 사진을 확인하고 승인하기 (FR8.3, FR8.4, FR8.5). Given/When/Then acceptance tests,
// written before the U5 implementation (plan Step 8, Testing Contract custom ordering).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  readPhotos,
  registerGuest,
  reviewPhoto,
  startTestServer,
  u5Of,
  uploadAndFindId,
  uploadPhoto,
  valueOf,
  type GuestPhotos,
  type TestGuest,
  type TestServer,
} from '../support/test-server';
import { jpegPhoto } from '../support/test-photos';

describe('US5.2 review and approve photos', () => {
  let server: TestServer;
  let minji: TestGuest;
  let junho: TestGuest;
  let cookie: string;
  beforeEach(async () => {
    server = await startTestServer();
    minji = await registerGuest(server, '민지');
    junho = await registerGuest(server, '준호');
    ({ cookie } = await adminCookie(server));
  });
  afterEach(async () => {
    await server.close();
  });

  it('AC5.2.1 Given a pending photo, When guests read the collection, Then neither another guest nor the uploader sees it; the uploader sees only the count', async () => {
    await uploadAndFindId(server, minji, cookie, await jpegPhoto());
    const own = valueOf<GuestPhotos>(await readPhotos(server, minji));
    expect(own).toEqual({ photos: [], myPendingCount: 1, mySubmissions: [{ uploadedAt: expect.any(String), status: 'pending' }] });
    const other = valueOf<GuestPhotos>(await readPhotos(server, junho));
    expect(other).toEqual({ photos: [], myPendingCount: 0, mySubmissions: [] });
  });

  it('AC5.2.2 Given a pending photo, When approved, Then the next read shows it; When rejected, Then it is not shown', async () => {
    const photo = await jpegPhoto();
    const approved = await uploadAndFindId(server, minji, cookie, photo);
    const rejected = await uploadAndFindId(server, minji, cookie, photo);
    expect((await reviewPhoto(server, cookie, approved, 'approved')).status).toBe(200);
    expect((await reviewPhoto(server, cookie, rejected, 'rejected')).status).toBe(200);

    const seen = valueOf<GuestPhotos>(await readPhotos(server, junho));
    expect(seen.photos.map((p) => p.photoId)).toEqual([approved]);
    expect(seen.photos[0]).toMatchObject({ nickname: '민지' });
    expect(seen.photos[0]?.thumbUrl).toContain(`photos/${approved}/thumb.jpg`);
    expect(seen.photos[0]?.url).toContain(`photos/${approved}/display.jpg`);
    // The uploader's pending count drops: one approved, one rejected.
    expect(valueOf<GuestPhotos>(await readPhotos(server, minji)).myPendingCount).toBe(0);
  });

  it('AC5.2.3 Given a pending photo, Then its photoId and address are in no answer a guest gets (upload answer, collection, C9)', async () => {
    const upload = await uploadPhoto(server, minji, await jpegPhoto());
    const [stored] = (await server.db.query<{ photo_id: string }>('SELECT photo_id FROM photo'))
      .rows;
    if (!stored) throw new Error('no photo');
    const id = stored.photo_id;
    expect(upload.text).not.toContain(id);
    expect((await readPhotos(server, minji)).text).not.toContain(id);
    expect((await readPhotos(server, junho)).text).not.toContain(id);
    expect(JSON.stringify(await u5Of(server).photosRead.listApprovedPhotos())).not.toContain(id);
  });

  it('AC5.2.4 Given the private store, Then an unsigned address and an expired signed address do not open', async () => {
    const id = await uploadAndFindId(server, minji, cookie, await jpegPhoto());
    await reviewPhoto(server, cookie, id, 'approved');
    const [item] = valueOf<GuestPhotos>(await readPhotos(server, junho)).photos;
    const storage = server.storage;
    if (!item || !storage) throw new Error('setup failed');
    const now = server.clock.now();
    expect(storage.open(item.thumbUrl, now).ok).toBe(true);
    expect(storage.open(item.url.split('?')[0] ?? '', now)).toMatchObject({
      ok: false,
      error: { code: 'NOT_SIGNED' },
    });
    const afterExpiry = new Date(Date.parse(item.urlExpiresAt) + 1_000);
    expect(storage.open(item.url, afterExpiry)).toMatchObject({
      ok: false,
      error: { code: 'EXPIRED' },
    });
    // A tampered signature does not open either.
    expect(storage.open(item.url.replace(/signature=[^&]+/, 'signature=00'), now).ok).toBe(false);
  });
});
