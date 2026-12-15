// C9 approved photos (owner U5, BR8.1, BR8.2). Read by U6 and U7.
// Written before the U5 implementation (plan Step 7, Testing Contract custom ordering).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { approvedPhotoSchema } from '@contracts/photos-read';
import {
  adminCookie,
  registerGuest,
  reviewPhoto,
  startTestServer,
  u5Of,
  uploadAndFindId,
  type TestServer,
} from '../support/test-server';
import { jpegPhoto } from '../support/test-photos';

describe('C9 photos-read', () => {
  let server: TestServer;
  let cookie: string;
  beforeEach(async () => {
    server = await startTestServer();
    ({ cookie } = await adminCookie(server));
  });
  afterEach(async () => {
    await server.close();
  });

  const reader = () => u5Of(server).photosRead;

  it('lists only approved photos, in approval order, in the C9 shape', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    const photo = await jpegPhoto();
    const first = await uploadAndFindId(server, minji, cookie, photo);
    const second = await uploadAndFindId(server, junho, cookie, photo);
    const pending = await uploadAndFindId(server, minji, cookie, photo);
    const rejected = await uploadAndFindId(server, junho, cookie, photo);
    // Approve the second one first: the order is approval order, not upload order.
    await reviewPhoto(server, cookie, second, 'approved');
    server.clock.advance(1_000);
    await reviewPhoto(server, cookie, first, 'approved');
    await reviewPhoto(server, cookie, rejected, 'rejected');

    const listed = await reader().listApprovedPhotos();
    expect(listed.ok).toBe(true);
    if (!listed.ok) return;
    expect(listed.value.map((p) => p.photoId)).toEqual([second, first]);
    expect(listed.value.map((p) => p.nickname)).toEqual(['준호', '민지']);
    for (const item of listed.value) expect(approvedPhotoSchema.parse(item)).toEqual(item);
    const text = JSON.stringify(listed.value);
    expect(text).not.toContain(pending);
    expect(text).not.toContain(rejected);
  });

  it('drops a photo taken down again (approved -> rejected)', async () => {
    const minji = await registerGuest(server, '민지');
    const id = await uploadAndFindId(server, minji, cookie, await jpegPhoto());
    await reviewPhoto(server, cookie, id, 'approved');
    await reviewPhoto(server, cookie, id, 'rejected');
    expect(await reader().listApprovedPhotos()).toEqual({ ok: true, value: [] });
  });

  it('gives a short-lived signed URL of the display image, never a permanent address', async () => {
    const minji = await registerGuest(server, '민지');
    const id = await uploadAndFindId(server, minji, cookie, await jpegPhoto());
    await reviewPhoto(server, cookie, id, 'approved');
    const listed = await reader().listApprovedPhotos();
    if (!listed.ok) throw new Error('list failed');
    const [item] = listed.value;
    if (!item) throw new Error('no item');
    const storage = server.storage;
    if (!storage) throw new Error('no storage');
    expect(item.url).toContain(`photos/${id}/display.jpg`);
    expect(item.url).toContain('signature=');
    // The signed URL opens; the bare object address does not (AC5.2.4).
    expect(storage.open(item.url, server.clock.now()).ok).toBe(true);
    const bare = item.url.split('?')[0] ?? '';
    expect(storage.open(bare, server.clock.now())).toMatchObject({ ok: false });
    // Expires 15 minutes after the start of the current 10-minute window (BR5.3).
    const expires = Date.parse(item.urlExpiresAt);
    expect(expires - server.clock.now().getTime()).toBeGreaterThan(5 * 60_000);
    expect(expires - server.clock.now().getTime()).toBeLessThanOrEqual(15 * 60_000);
  });

  it('answers STORAGE_UNAVAILABLE (retryable) when a URL cannot be signed', async () => {
    const minji = await registerGuest(server, '민지');
    const id = await uploadAndFindId(server, minji, cookie, await jpegPhoto());
    await reviewPhoto(server, cookie, id, 'approved');
    if (!server.storage) throw new Error('no storage');
    server.storage.fail.sign = () => true;
    expect(await reader().listApprovedPhotos()).toMatchObject({
      ok: false,
      error: { code: 'STORAGE_UNAVAILABLE', retryable: true },
    });
  });

  it('countPhotosByGuest counts every status, and 0 for a guest with none', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    const photo = await jpegPhoto();
    const a = await uploadAndFindId(server, minji, cookie, photo);
    const b = await uploadAndFindId(server, minji, cookie, photo);
    await uploadAndFindId(server, minji, cookie, photo);
    await reviewPhoto(server, cookie, a, 'approved');
    await reviewPhoto(server, cookie, b, 'rejected');
    expect(await reader().countPhotosByGuest([minji.guestId, junho.guestId, 'nobody'])).toEqual({
      ok: true,
      value: { [minji.guestId]: 3, [junho.guestId]: 0, nobody: 0 },
    });
  });
});
