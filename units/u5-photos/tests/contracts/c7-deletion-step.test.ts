// C7 deletion step photos.photos (owner U5, order 50, BR6.1, BR6.2).
// Written before the U5 implementation (plan Step 7, Testing Contract custom ordering).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DELETION_STEP_ORDER } from '@contracts/guest-deletion';
import {
  adminCookie,
  registerGuest,
  startTestServer,
  u5Of,
  uploadAndFindId,
  type TestServer,
} from '../support/test-server';
import { jpegPhoto } from '../support/test-photos';
import { filesOf, storedKeys } from '../support/test-storage';

describe('C7 photos.photos', () => {
  let server: TestServer;
  let cookie: string;
  beforeEach(async () => {
    server = await startTestServer();
    ({ cookie } = await adminCookie(server));
  });
  afterEach(async () => {
    await server.close();
  });

  const step = () => u5Of(server).deletionStep;
  const storage = () => {
    if (!server.storage) throw new Error('no storage');
    return server.storage;
  };
  const rowsOf = async (guestId: string) => {
    const r = await server.db.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM photo WHERE guest_id = $1',
      [guestId],
    );
    return r.rows[0]?.n;
  };

  it('is registered with U3 as photos.photos, order 50, between U4 and identity.delete', () => {
    expect(step().id).toBe('photos.photos');
    expect(step().order).toBe(DELETION_STEP_ORDER['photos.photos']);
    expect(step().order).toBe(50);
    expect(server.composed.u3.registeredDeletionStepIds()).toEqual([
      'identity.revoke-access',
      'records.flowers-messages',
      'photos.photos',
      'identity.delete',
    ]);
    const logged = server.logger.find('deletion.steps_registered')[0];
    expect(logged?.obj.steps).toContain('photos.photos');
  });

  it('deleteOne removes the guest two files per photo and the records, and reports removed', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    const photo = await jpegPhoto();
    const a = await uploadAndFindId(server, minji, cookie, photo);
    const b = await uploadAndFindId(server, minji, cookie, photo);
    const kept = await uploadAndFindId(server, junho, cookie, photo);

    expect(await step().deleteOne(minji.guestId)).toEqual({ ok: true, value: { removed: 2 } });
    expect(await rowsOf(minji.guestId)).toBe(0);
    expect(await rowsOf(junho.guestId)).toBe(1);
    expect(storedKeys(storage())).toEqual(filesOf(kept).sort());
    for (const key of [...filesOf(a), ...filesOf(b)])
      expect(storage().objects.has(key)).toBe(false);
  });

  it('answers removed 0 when run again or for a guest with no photos (idempotent)', async () => {
    const minji = await registerGuest(server, '민지');
    await uploadAndFindId(server, minji, cookie, await jpegPhoto());
    expect(await step().deleteOne(minji.guestId)).toEqual({ ok: true, value: { removed: 1 } });
    expect(await step().deleteOne(minji.guestId)).toEqual({ ok: true, value: { removed: 0 } });
    expect(await step().deleteOne('never-uploaded')).toEqual({ ok: true, value: { removed: 0 } });
  });

  it('stops with a retryable failure when one file cannot be deleted, then a rerun removes the rest', async () => {
    const minji = await registerGuest(server, '민지');
    const photo = await jpegPhoto();
    const a = await uploadAndFindId(server, minji, cookie, photo);
    // Photos are deleted oldest first; a later upload time makes b the second one.
    server.clock.advance(1_000);
    const b = await uploadAndFindId(server, minji, cookie, photo);
    // The second photo's thumbnail cannot be deleted this time.
    storage().fail.delete = (key) => key === `photos/${b}/thumb.jpg`;
    expect(await step().deleteOne(minji.guestId)).toMatchObject({
      ok: false,
      error: { code: 'STORAGE_UNAVAILABLE', retryable: true },
    });
    // What was already deleted stays deleted; the failing photo's record is kept.
    expect(storage().objects.has(`photos/${a}/display.jpg`)).toBe(false);
    expect(await rowsOf(minji.guestId)).toBe(1);

    storage().fail.delete = undefined;
    expect(await step().deleteOne(minji.guestId)).toEqual({ ok: true, value: { removed: 1 } });
    expect(await rowsOf(minji.guestId)).toBe(0);
    expect(storedKeys(storage())).toEqual([]);
  });

  it('deleteAll removes every record and every file under photos/, orphans included (BR6.2)', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    const photo = await jpegPhoto();
    await uploadAndFindId(server, minji, cookie, photo);
    await uploadAndFindId(server, junho, cookie, photo);
    // A file no record points at (BR2.6).
    await storage().put('photos/orphan-1/display.jpg', new Uint8Array([1, 2, 3]));

    expect(await step().deleteAll()).toEqual({ ok: true, value: { removed: 2 } });
    expect(storedKeys(storage())).toEqual([]);
    const left = await server.db.query<{ n: number }>('SELECT count(*)::int AS n FROM photo');
    expect(left.rows[0]?.n).toBe(0);
    expect(await step().deleteAll()).toEqual({ ok: true, value: { removed: 0 } });
  });
});
