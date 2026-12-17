/**
 * C7 contract change for U7 (U7 functional design review R-02, BR4.4, BR4.8, BR5.2; U7 code
 * generation plan Step 2 and 4): GuestDeletionStatusReader.latestAllDeletion() reads the
 * state of the latest "delete everything" run (scope all). An unfinished run comes first; a
 * finished one carries completedAt and the steps that were skipped; scope one runs are never
 * looked at; no guest id and no admin id leave U3. Written before the implementation.
 */
import { afterEach, beforeEach, describe, expect, expectTypeOf, it } from 'vitest';
import type { Result } from '@contracts/common';
import type { GuestDeletionRunView, GuestDeletionStatusReader } from '@contracts/guest-deletion';
import {
  createDeletionRecordRepository,
  type DeletionRecordRepository,
  type NewDeletionRecord,
} from '../../server/retention/deletion-record-repository';
import { createDeletionStatusReader } from '../../server/retention/deletion-status';
import { ManualClock } from '../support/manual-clock';
import { createFailingDatabase, createTestDatabase, type TestDatabase } from '../support/test-db';
import { createAdmin, type TestAdmin } from '../support/test-server';

const T0 = Date.parse('2028-02-28T01:00:00.000Z');
const at = (ms: number) => new Date(T0 + ms);

describe('C7 GuestDeletionStatusReader.latestAllDeletion', () => {
  let db: TestDatabase;
  let admin: TestAdmin;
  let records: DeletionRecordRepository;
  let reader: GuestDeletionStatusReader;

  const allRun = (deletionId: string, ms: number): NewDeletionRecord => ({
    deletionId,
    scope: 'all',
    subjectGuestId: null,
    requestedOn: '2028-02-28',
    startedAt: at(ms),
    performedBy: admin.adminId,
    overSevenDays: false,
  });
  const oneRun = (deletionId: string, guestId: string, ms: number): NewDeletionRecord => ({
    ...allRun(deletionId, ms),
    scope: 'one',
    subjectGuestId: guestId,
  });

  async function latest(): Promise<GuestDeletionRunView | null> {
    const result = await reader.latestAllDeletion();
    if (!result.ok) throw new Error(`latestAllDeletion failed: ${result.error.code}`);
    return result.value;
  }

  beforeEach(async () => {
    db = await createTestDatabase();
    admin = await createAdmin({ db, clock: new ManualClock('2028-02-28T00:00:00.000Z') });
    records = createDeletionRecordRepository(db);
    reader = createDeletionStatusReader(db);
  });
  afterEach(async () => {
    await db.close();
  });

  it('is a contract read that answers a Result of a run view or null', () => {
    expectTypeOf<GuestDeletionStatusReader['latestAllDeletion']>().returns.toEqualTypeOf<
      Promise<Result<GuestDeletionRunView | null>>
    >();
  });

  it('answers null when there has been no "delete everything" run', async () => {
    expect(await latest()).toBeNull();
  });

  it('answers the unfinished run with its steps so far, before any finished run (BR4.4)', async () => {
    // A finished run that started later than the one still open.
    await records.insert(allRun('done-later', 5_000));
    await records.markStepDone('done-later', 'identity.revoke-access');
    await records.complete('done-later', at(6_000), []);
    await records.insert(allRun('open', 1_000));
    await records.markStepDone('open', 'identity.revoke-access');
    await records.markStepDone('open', 'records.flowers-messages');

    expect(await latest()).toEqual({
      deletionId: 'open',
      startedAt: at(1_000).toISOString(),
      completedAt: null,
      stepsDone: ['identity.revoke-access', 'records.flowers-messages'],
      stepsSkipped: [],
      failedStep: null,
      overSevenDays: false,
    });
  });

  it('keeps the step that failed on an unfinished run (BR4.8)', async () => {
    await records.insert(allRun('stopped', 0));
    await records.markStepDone('stopped', 'identity.revoke-access');
    await records.markFailed('stopped', 'photos.photos');
    expect(await latest()).toMatchObject({
      deletionId: 'stopped',
      completedAt: null,
      failedStep: 'photos.photos',
    });
  });

  it('answers the latest finished run with completedAt and the skipped steps as they are', async () => {
    await records.insert(allRun('older', 0));
    await records.complete('older', at(500), []);
    await records.insert(allRun('newer', 2_000));
    await records.markStepDone('newer', 'identity.revoke-access');
    await records.markStepDone('newer', 'identity.delete');
    await records.complete('newer', at(3_000), ['records.flowers-messages', 'photos.photos']);

    expect(await latest()).toEqual({
      deletionId: 'newer',
      startedAt: at(2_000).toISOString(),
      completedAt: at(3_000).toISOString(),
      stepsDone: ['identity.revoke-access', 'identity.delete'],
      stepsSkipped: ['records.flowers-messages', 'photos.photos'],
      failedStep: null,
      overSevenDays: false,
    });
  });

  it('never looks at runs for one guest, open or finished, even newer ones', async () => {
    await records.insert(oneRun('guest-open', 'guest-a', 9_000));
    await records.insert(oneRun('guest-done', 'guest-b', 8_000));
    await records.complete('guest-done', at(8_500), []);
    expect(await latest()).toBeNull();

    await records.insert(allRun('all', 1_000));
    expect((await latest())?.deletionId).toBe('all');
  });

  it('carries no guest id and no admin id (BR5.2)', async () => {
    await records.insert(oneRun('guest-run', 'guest-secret-id', 0));
    await records.insert(allRun('all', 1_000));
    const view = await latest();
    expect(Object.keys(view ?? {}).sort()).toEqual([
      'completedAt',
      'deletionId',
      'failedStep',
      'overSevenDays',
      'startedAt',
      'stepsDone',
      'stepsSkipped',
    ]);
    const text = JSON.stringify(view);
    expect(text).not.toContain(admin.adminId);
    expect(text).not.toContain('guest-secret-id');
  });

  it('turns a store failure into INTERNAL, retryable, without throwing', async () => {
    const failing = createDeletionStatusReader(createFailingDatabase());
    const result = await failing.latestAllDeletion();
    expect(result).toMatchObject({ ok: false, error: { code: 'INTERNAL', retryable: true } });
    expect(JSON.stringify(result)).not.toContain('ECONNREFUSED');
  });
});

describe('DeletionRecord repository findLatest', () => {
  let db: TestDatabase;
  let records: DeletionRecordRepository;

  const run = (deletionId: string, scope: 'one' | 'all', ms: number): NewDeletionRecord => ({
    deletionId,
    scope,
    subjectGuestId: scope === 'all' ? null : `guest-${deletionId}`,
    requestedOn: null,
    startedAt: at(ms),
    performedBy: null,
    overSevenDays: false,
  });

  beforeEach(async () => {
    db = await createTestDatabase();
    records = createDeletionRecordRepository(db);
  });
  afterEach(async () => {
    await db.close();
  });

  it('gives the unfinished record of the scope first, else the one that started last', async () => {
    expect(await records.findLatest('all')).toBeNull();
    await records.insert(run('a1', 'all', 0));
    await records.complete('a1', at(100), []);
    await records.insert(run('a2', 'all', 2_000));
    await records.complete('a2', at(2_100), []);
    expect((await records.findLatest('all'))?.deletionId).toBe('a2');

    await records.insert(run('a3', 'all', 1_000));
    expect((await records.findLatest('all'))?.deletionId).toBe('a3');
  });

  it('keeps the scopes apart', async () => {
    await records.insert(run('o1', 'one', 5_000));
    await records.insert(run('a1', 'all', 0));
    expect((await records.findLatest('all'))?.deletionId).toBe('a1');
    expect((await records.findLatest('one'))?.deletionId).toBe('o1');
  });
});
