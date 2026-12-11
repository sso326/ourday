import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isUniqueViolation } from '../../server/db/queryable';
import {
  createDeletionRecordRepository,
  OPEN_SUBJECT_CONSTRAINT,
  type NewDeletionRecord,
} from '../../server/retention/deletion-record-repository';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

const T0 = new Date('2027-01-12T03:00:00.000Z');
const at = (ms: number) => new Date(T0.getTime() + ms);

const record = (id: string, subject: string | null, ms = 0): NewDeletionRecord => ({
  deletionId: id,
  scope: subject === null ? 'all' : 'one',
  subjectGuestId: subject,
  requestedOn: subject === null ? null : '2027-01-04',
  startedAt: at(ms),
  performedBy: null,
  overSevenDays: true,
});

describe('DeletionRecord repository', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await createTestDatabase();
  });
  afterEach(async () => {
    await db.close();
  });

  it('inserts a record and reads the date back as the same text', async () => {
    const repo = createDeletionRecordRepository(db);
    const inserted = await repo.insert(record('d1', 'g1'));
    expect(inserted).toEqual({
      ...record('d1', 'g1'),
      completedAt: null,
      stepsDone: [],
      stepsSkipped: [],
      failedStep: null,
    });
    expect(await repo.getById('d1')).toEqual(inserted);
    expect(await repo.getById('missing')).toBeNull();
  });

  it('finds the open record of a guest, and of "all"', async () => {
    const repo = createDeletionRecordRepository(db);
    await repo.insert(record('d1', 'g1'));
    await repo.insert(record('d2', null));
    expect((await repo.findOpen('one', 'g1'))?.deletionId).toBe('d1');
    expect((await repo.findOpen('all', null))?.deletionId).toBe('d2');
    expect(await repo.findOpen('one', 'g2')).toBeNull();
  });

  it('refuses a second open record for the same subject with the named violation', async () => {
    const repo = createDeletionRecordRepository(db);
    await repo.insert(record('d1', 'g1'));
    const error = await repo.insert(record('d2', 'g1')).catch((e: unknown) => e);
    expect(isUniqueViolation(error, OPEN_SUBJECT_CONSTRAINT)).toBe(true);
  });

  it('appends each finished step once, in order', async () => {
    const repo = createDeletionRecordRepository(db);
    await repo.insert(record('d1', 'g1'));
    await repo.markStepDone('d1', 'identity.revoke-access');
    await repo.markStepDone('d1', 'identity.revoke-access');
    await repo.markStepDone('d1', 'identity.delete');
    expect((await repo.getById('d1'))?.stepsDone).toEqual([
      'identity.revoke-access',
      'identity.delete',
    ]);
  });

  it('records a failure, then completion clears it and closes the record', async () => {
    const repo = createDeletionRecordRepository(db);
    await repo.insert(record('d1', 'g1'));
    await repo.markFailed('d1', 'photos.photos');
    expect((await repo.getById('d1'))?.failedStep).toBe('photos.photos');
    await repo.complete('d1', at(5000), []);
    expect(await repo.getById('d1')).toMatchObject({
      failedStep: null,
      completedAt: at(5000),
      stepsSkipped: [],
    });
    expect(await repo.findOpen('one', 'g1')).toBeNull();
    await repo.insert(record('d3', 'g1'));
  });

  it('saves the skipped steps on completion, in the given order, and lists them back (BR4.2)', async () => {
    const repo = createDeletionRecordRepository(db);
    await repo.insert(record('d1', 'g1'));
    await repo.markStepDone('d1', 'identity.revoke-access');
    await repo.markStepDone('d1', 'identity.delete');
    await repo.complete('d1', at(1000), ['records.flowers-messages', 'photos.photos']);
    const saved = await repo.getById('d1');
    expect(saved).toMatchObject({
      stepsDone: ['identity.revoke-access', 'identity.delete'],
      stepsSkipped: ['records.flowers-messages', 'photos.photos'],
      completedAt: at(1000),
    });
    const [listed] = await repo.listRecent(1);
    expect(listed?.stepsSkipped).toEqual(['records.flowers-messages', 'photos.photos']);
    // An open record has no skipped steps yet.
    await repo.insert(record('d2', 'g2', 2000));
    expect((await repo.findOpen('one', 'g2'))?.stepsSkipped).toEqual([]);
  });

  it('lists the most recent first, up to the limit', async () => {
    const repo = createDeletionRecordRepository(db);
    await repo.insert(record('old', 'g1', 0));
    await repo.insert(record('new', 'g2', 2000));
    await repo.insert(record('mid', 'g3', 1000));
    expect((await repo.listRecent(10)).map((r) => r.deletionId)).toEqual(['new', 'mid', 'old']);
    expect((await repo.listRecent(2)).map((r) => r.deletionId)).toEqual(['new', 'mid']);
  });
});
