// Review service, photo reads, C9 reader (plan Step 13).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness } from '../support/service-harness';
import { jpegPhoto } from '../support/test-photos';

describe('review service', () => {
  let h: Harness;
  beforeEach(async () => {
    h = await createHarness();
    await h.upload.upload(h.request('g1', await jpegPhoto()));
  });
  afterEach(async () => {
    await h.close();
  });

  it('approves, takes down, approves again; each change is logged with from and to', async () => {
    expect(await h.review.review('admin-1', 'photo-1', 'approved')).toEqual({
      ok: true,
      value: { photoId: 'photo-1', status: 'approved', changed: true },
    });
    expect(await h.review.review('admin-1', 'photo-1', 'rejected')).toMatchObject({
      value: { status: 'rejected', changed: true },
    });
    expect(await h.review.review('admin-2', 'photo-1', 'approved')).toMatchObject({
      value: { status: 'approved', changed: true },
    });
    expect(
      h.logger.find('photos.reviewed').map((l) => [l.obj.from, l.obj.to, l.obj.adminId]),
    ).toEqual([
      ['pending', 'approved', 'admin-1'],
      ['approved', 'rejected', 'admin-1'],
      ['rejected', 'approved', 'admin-2'],
    ]);
  });

  it('the same action twice succeeds without a change and without a log line', async () => {
    await h.review.review('admin-1', 'photo-1', 'approved');
    expect(await h.review.review('admin-2', 'photo-1', 'approved')).toMatchObject({
      ok: true,
      value: { changed: false },
    });
    expect(h.logger.find('photos.reviewed')).toHaveLength(1);
  });

  it('back to pending or an unknown target is INVALID_INPUT; an unknown photo is NOT_FOUND', async () => {
    expect(await h.review.review('admin-1', 'photo-1', 'pending')).toMatchObject({
      ok: false,
      error: { code: 'INVALID_INPUT' },
    });
    expect(await h.review.review('admin-1', 'photo-1', 'hidden')).toMatchObject({
      ok: false,
      error: { code: 'INVALID_INPUT' },
    });
    expect(await h.review.review('admin-1', 'nope', 'approved')).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
  });

  it('two admins pressing different buttons at once leave one consistent result', async () => {
    const [a, b] = await Promise.all([
      h.review.review('admin-1', 'photo-1', 'approved'),
      h.review.review('admin-2', 'photo-1', 'rejected'),
    ]);
    const row = (
      await h.db.query<{ status: string; approved_at: unknown }>(
        'SELECT status, approved_at FROM photo',
      )
    ).rows[0];
    expect(a.ok || b.ok).toBe(true);
    expect(row?.status === 'approved').toBe(row?.approved_at !== null);
  });

  it('the switch goes to C2 and is logged', async () => {
    expect(await h.review.setUploadsOpen('admin-1', false)).toMatchObject({
      ok: true,
      value: { photoUploadsOpen: false },
    });
    expect(h.toggles).toEqual([{ adminId: 'admin-1', open: false }]);
    expect(h.logger.find('photos.uploads_toggled')[0]?.obj).toMatchObject({
      adminId: 'admin-1',
      open: false,
    });
  });
});

describe('photo reads and C9', () => {
  let h: Harness;
  beforeEach(async () => {
    h = await createHarness();
    const photo = await jpegPhoto();
    for (let i = 0; i < 3; i += 1) await h.upload.upload(h.request(i === 2 ? 'g2' : 'g1', photo));
  });
  afterEach(async () => {
    await h.close();
  });

  it('the guest collection holds approved photos only, latest approval first, with both URLs and my pending count', async () => {
    await h.review.review('admin-1', 'photo-1', 'approved');
    h.clock.advance(1_000);
    await h.review.review('admin-1', 'photo-3', 'approved');
    const mine = await h.reads.guestCollection('g1');
    if (!mine.ok) throw new Error('read failed');
    expect(mine.value.myPendingCount).toBe(1);
    expect(mine.value.photos.map((p) => [p.photoId, p.nickname])).toEqual([
      ['photo-3', '준호'],
      ['photo-1', '민지'],
    ]);
    expect(mine.value.photos[0]?.thumbUrl).toContain('photos/photo-3/thumb.jpg');
    expect(JSON.stringify(mine.value)).not.toContain('photo-2');
  });

  it('two reads in one window give the same URLs; the next window gives new ones', async () => {
    await h.review.review('admin-1', 'photo-1', 'approved');
    const a = await h.reads.guestCollection('g2');
    h.clock.advance(60_000);
    const b = await h.reads.guestCollection('g2');
    h.clock.advance(10 * 60_000);
    const c = await h.reads.guestCollection('g2');
    const url = (r: typeof a) => (r.ok ? r.value.photos[0]?.url : undefined);
    expect(url(b)).toBe(url(a));
    expect(url(c)).not.toBe(url(a));
  });

  it('shows a renamed guest by the new nickname and a guest C1 no longer knows with an empty one', async () => {
    await h.review.review('admin-1', 'photo-1', 'approved');
    h.guests.known.set('g1', '민지2');
    const renamed = await h.photosRead.listApprovedPhotos();
    expect(renamed.ok && renamed.value[0]?.nickname).toBe('민지2');
    h.guests.known.delete('g1');
    const gone = await h.photosRead.listApprovedPhotos();
    expect(gone.ok && gone.value[0]?.nickname).toBe('');
  });

  it('a URL that cannot be signed makes the read STORAGE_UNAVAILABLE; a C1 failure is passed on', async () => {
    await h.review.review('admin-1', 'photo-1', 'approved');
    h.storage.fail.sign = () => true;
    expect(await h.reads.guestCollection('g1')).toMatchObject({
      ok: false,
      error: { code: 'STORAGE_UNAVAILABLE' },
    });
    h.storage.fail.sign = undefined;
    h.guests.broken = true;
    expect(await h.photosRead.listApprovedPhotos()).toMatchObject({
      ok: false,
      error: { code: 'INTERNAL' },
    });
  });

  it('the admin list gives counts of all three and one status at a time', async () => {
    await h.review.review('admin-1', 'photo-1', 'approved');
    await h.review.review('admin-1', 'photo-2', 'rejected');
    const pending = await h.reads.adminList('pending');
    expect(pending).toMatchObject({
      ok: true,
      value: { counts: { pending: 1, approved: 1, rejected: 1 } },
    });
    expect(
      pending.ok && pending.value.photos.map((p) => [p.photoId, p.status, p.nickname]),
    ).toEqual([['photo-3', 'pending', '준호']]);
    const rejected = await h.reads.adminList('rejected');
    expect(rejected.ok && rejected.value.photos[0]).toMatchObject({
      photoId: 'photo-2',
      approvedAt: null,
      width: expect.any(Number),
    });
  });
});
