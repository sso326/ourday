// US8.2 요청 받은 하객 기록 지우기, U5 몫 (FR11.3, AC8.2.1). Given/When/Then acceptance tests,
// written before the U5 implementation (plan Step 8, Testing Contract custom ordering).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  adminPhotos,
  call,
  deleteGuest,
  readPhotos,
  registerGuest,
  reviewPhoto,
  startTestServer,
  u5Of,
  uploadAndFindId,
  valueOf,
  type AdminPhotos,
  type GuestPhotos,
  type TestServer,
} from '../support/test-server';
import { jpegPhoto } from '../support/test-photos';
import { filesOf, storedKeys } from '../support/test-storage';

interface DeletionAnswer {
  deletionId: string;
  stepsDone: string[];
  stepsSkipped: string[];
}

describe('US8.2 delete a guest: photos', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  it('AC8.2.1 Given a guest with approved and pending photos, When an admin deletes the guest, Then the records and both files are gone from the store, the collection, C9 and the admin list', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    const { cookie } = await adminCookie(server);
    const photo = await jpegPhoto();
    const approved = await uploadAndFindId(server, minji, cookie, photo);
    const waiting = await uploadAndFindId(server, minji, cookie, photo);
    const kept = await uploadAndFindId(server, junho, cookie, photo);
    await reviewPhoto(server, cookie, approved, 'approved');
    await reviewPhoto(server, cookie, kept, 'approved');

    const deletion = valueOf<DeletionAnswer>(await deleteGuest(server, cookie, minji.guestId));
    expect(deletion.stepsDone).toContain('photos.photos');

    const rows = await server.db.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM photo WHERE guest_id = $1',
      [minji.guestId],
    );
    expect(rows.rows[0]?.n).toBe(0);
    if (!server.storage) throw new Error('no storage');
    expect(storedKeys(server.storage)).toEqual(filesOf(kept).sort());

    const seen = valueOf<GuestPhotos>(await readPhotos(server, junho));
    expect(seen.photos.map((p) => p.photoId)).toEqual([kept]);
    const c9 = JSON.stringify(await u5Of(server).photosRead.listApprovedPhotos());
    expect(c9).not.toContain(approved);
    expect(c9).toContain(kept);
    for (const status of ['pending', 'approved', 'rejected'] as const) {
      const list = valueOf<AdminPhotos>(await adminPhotos(server, cookie, status));
      const text = JSON.stringify(list.photos);
      expect(text).not.toContain(approved);
      expect(text).not.toContain(waiting);
    }
  });

  it('Given U5 is composed, Then a U3 deletion record never lists photos.photos as skipped', async () => {
    const minji = await registerGuest(server, '민지');
    const { cookie } = await adminCookie(server);
    const deletion = valueOf<DeletionAnswer>(await deleteGuest(server, cookie, minji.guestId));
    expect(deletion.stepsSkipped).not.toContain('photos.photos');
    const records = valueOf<{ records: Array<{ stepsSkipped: string[] }> }>(
      await call(server, 'GET', '/admin/api/deletions', { cookie }),
    );
    for (const record of records.records)
      expect(record.stepsSkipped).not.toContain('photos.photos');
  });
});
