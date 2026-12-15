// The photo table through U5's repository, on PGlite (plan Step 12).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ALREADY_UPLOADED,
  createPhotoRepository,
  type NewPhoto,
  type PhotoRepository,
} from '../../server/records/photo-repository';
import { createCapturingLogger, type CapturingLogger } from '../support/capturing-logger';
import { createFailingDatabase, createTestDatabase, type TestDatabase } from '../support/test-db';

const T0 = new Date('2027-01-05T03:00:00Z');
const at = (seconds: number) => new Date(T0.getTime() + seconds * 1000);

let n = 0;
function photo(guestId: string, overrides: Partial<NewPhoto> = {}): NewPhoto {
  n += 1;
  return {
    photoId: `photo-${n}`,
    guestId,
    uploadKey: `upload-key-${n}-0123456789`,
    consentedAt: at(n),
    uploadedAt: at(n),
    width: 1600,
    height: 1200,
    byteSize: 1234,
    ...overrides,
  };
}

const approve = (repo: PhotoRepository, id: string, when: Date) =>
  repo.setStatus(id, 'pending', {
    status: 'approved',
    approvedAt: when,
    reviewedAt: when,
    reviewedBy: 'admin-1',
  });

describe('photo repository', () => {
  let db: TestDatabase;
  let logger: CapturingLogger;
  let repo: PhotoRepository;
  beforeEach(async () => {
    db = await createTestDatabase();
    logger = createCapturingLogger();
    repo = createPhotoRepository({ db, logger });
  });
  afterEach(async () => {
    await db.close();
  });

  it('saves a pending photo and finds it by guest and uploadKey', async () => {
    const p = photo('g1');
    const saved = await repo.insert(p);
    expect(saved).toMatchObject({
      ok: true,
      value: { photoId: p.photoId, status: 'pending', approvedAt: null, reviewedBy: null },
    });
    expect(await repo.findByUploadKey('g1', p.uploadKey)).toMatchObject({
      ok: true,
      value: { photoId: p.photoId },
    });
    expect(await repo.findByUploadKey('g2', p.uploadKey)).toEqual({ ok: true, value: null });
    expect(await repo.get('nope')).toEqual({ ok: true, value: null });
  });

  it('two saves with the same key at once: one wins, the other is ALREADY_UPLOADED', async () => {
    const results = await Promise.all([
      repo.insert(photo('g1', { uploadKey: 'same-key-0123456789' })),
      repo.insert(photo('g1', { uploadKey: 'same-key-0123456789' })),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toMatchObject({
      ok: false,
      error: { code: ALREADY_UPLOADED },
    });
    expect(logger.find('photos.store_failed')).toEqual([]);
  });

  it('lists approved photos in approval order and each status in its own order', async () => {
    const a = photo('g1');
    const b = photo('g1');
    const c = photo('g2');
    for (const p of [a, b, c]) await repo.insert(p);
    await approve(repo, b.photoId, at(100));
    await approve(repo, a.photoId, at(200));
    const approved = await repo.listApproved();
    expect(approved.ok && approved.value.map((p) => p.photoId)).toEqual([b.photoId, a.photoId]);
    // Approved and rejected: latest review first; pending: oldest upload first.
    const byStatus = await repo.listByStatus('approved');
    expect(byStatus.ok && byStatus.value.map((p) => p.photoId)).toEqual([a.photoId, b.photoId]);
    const pending = await repo.listByStatus('pending');
    expect(pending.ok && pending.value.map((p) => p.photoId)).toEqual([c.photoId]);
  });

  it('listLatestApproved reads only the latest N approved photos, latest approval first (BR5.5)', async () => {
    const a = photo('g1');
    const b = photo('g1');
    const c = photo('g2');
    const d = photo('g2');
    for (const p of [a, b, c, d]) await repo.insert(p);
    await approve(repo, a.photoId, at(100));
    await approve(repo, b.photoId, at(300));
    await approve(repo, c.photoId, at(200));
    // d stays pending and is never listed.
    const latest = await repo.listLatestApproved(2);
    expect(latest.ok && latest.value.map((p) => p.photoId)).toEqual([b.photoId, c.photoId]);
    const all = await repo.listLatestApproved(10);
    expect(all.ok && all.value.map((p) => p.photoId)).toEqual([b.photoId, c.photoId, a.photoId]);
    const failing = createPhotoRepository({ db: createFailingDatabase(), logger });
    expect(await failing.listLatestApproved(2)).toMatchObject({
      ok: false,
      error: { code: 'INTERNAL', retryable: true },
    });
  });

  it('counts by status, by guest (0 for none) and pending of one guest', async () => {
    const a = photo('g1');
    const b = photo('g1');
    const c = photo('g2');
    for (const p of [a, b, c]) await repo.insert(p);
    await approve(repo, a.photoId, at(50));
    expect(await repo.countsByStatus()).toEqual({
      ok: true,
      value: { pending: 2, approved: 1, rejected: 0 },
    });
    expect(await repo.countByGuest(['g1', 'g2', 'g3'])).toEqual({
      ok: true,
      value: { g1: 2, g2: 1, g3: 0 },
    });
    expect(await repo.countByGuest([])).toEqual({ ok: true, value: {} });
    expect(await repo.pendingCountOf('g1')).toEqual({ ok: true, value: 1 });
  });

  it('setStatus changes only from the expected status', async () => {
    const a = photo('g1');
    await repo.insert(a);
    expect(await approve(repo, a.photoId, at(10))).toEqual({ ok: true, value: { changed: 1 } });
    expect(await approve(repo, a.photoId, at(20))).toEqual({ ok: true, value: { changed: 0 } });
    const took = await repo.setStatus(a.photoId, 'approved', {
      status: 'rejected',
      approvedAt: null,
      reviewedAt: at(30),
      reviewedBy: 'admin-2',
    });
    expect(took).toEqual({ ok: true, value: { changed: 1 } });
    expect(await repo.get(a.photoId)).toMatchObject({
      value: { status: 'rejected', approvedAt: null, reviewedBy: 'admin-2' },
    });
  });

  it('deletes one photo idempotently and all photos', async () => {
    const a = photo('g1');
    const b = photo('g2');
    await repo.insert(a);
    await repo.insert(b);
    expect(await repo.photoIdsOfGuest('g1')).toEqual({ ok: true, value: [a.photoId] });
    expect(await repo.deleteOne(a.photoId)).toEqual({ ok: true, value: { removed: 1 } });
    expect(await repo.deleteOne(a.photoId)).toEqual({ ok: true, value: { removed: 0 } });
    expect(await repo.deleteAll()).toEqual({ ok: true, value: { removed: 1 } });
    expect(await repo.deleteAll()).toEqual({ ok: true, value: { removed: 0 } });
  });

  it('a database failure comes back as INTERNAL (retryable) and is logged without data', async () => {
    const failing = createPhotoRepository({ db: createFailingDatabase(), logger });
    expect(await failing.insert(photo('g1'))).toMatchObject({
      ok: false,
      error: { code: 'INTERNAL', retryable: true },
    });
    expect(await failing.listApproved()).toMatchObject({ ok: false, error: { code: 'INTERNAL' } });
    const lines = logger.find('photos.store_failed');
    expect(lines.map((l) => l.obj.operation)).toEqual(['record.insert', 'record.list']);
    expect(lines[0]?.obj).toMatchObject({ errorCode: 'ECONNREFUSED' });
    expect(logger.text()).not.toContain('upload-key');
  });
});
