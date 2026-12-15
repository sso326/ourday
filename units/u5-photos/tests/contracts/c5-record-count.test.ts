// C5 guestRecordCount column 사진 (U5 registers, U3 shows it, BR8.2).
// Written before the U5 implementation (plan Step 7, Testing Contract custom ordering).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  call,
  registerGuest,
  reviewPhoto,
  startTestServer,
  u5Of,
  uploadAndFindId,
  valueOf,
  type TestServer,
} from '../support/test-server';
import { jpegPhoto } from '../support/test-photos';

interface GuestList {
  columns: Array<{ id: string; label: string }>;
  partial: boolean;
  guests: Array<{ guestId: string; counts: Record<string, number | null> }>;
}

describe('C5 record-count column for photos', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  it('registers one column, 사진, after U4 꽃·메시지', async () => {
    const registration = u5Of(server).recordCount;
    expect(registration).toMatchObject({ id: 'photos', label: '사진', order: 50 });
    expect(await registration.countByGuest(['nobody'])).toEqual({ ok: true, value: { nobody: 0 } });
  });

  it('shows each guest photo count in every status in the admin guest list', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    const { cookie } = await adminCookie(server);
    const photo = await jpegPhoto();
    const a = await uploadAndFindId(server, minji, cookie, photo);
    const b = await uploadAndFindId(server, minji, cookie, photo);
    await reviewPhoto(server, cookie, a, 'approved');
    await reviewPhoto(server, cookie, b, 'rejected');

    const list = valueOf<GuestList>(await call(server, 'GET', '/admin/api/guests', { cookie }));
    expect(list.columns).toEqual([
      { id: 'flowers-messages', label: '꽃·메시지' },
      { id: 'photos', label: '사진' },
    ]);
    const counts = Object.fromEntries(list.guests.map((g) => [g.guestId, g.counts.photos]));
    expect(counts).toEqual({ [minji.guestId]: 2, [junho.guestId]: 0 });
  });
});
