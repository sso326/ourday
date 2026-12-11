import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createGardenSettingsRepository,
  GardenSettingsVersionConflict,
  type GardenSettingsRow,
} from '../../server/garden/garden-settings-repository';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

const T0 = new Date('2027-01-05T03:00:00.000Z');
const T1 = new Date('2027-02-27T05:00:00.000Z');

function values(row: GardenSettingsRow) {
  const { version: _version, ...rest } = row;
  return rest;
}

describe('GardenSettings repository', () => {
  let db: TestDatabase;
  beforeEach(async () => {
    db = await createTestDatabase();
  });
  afterEach(async () => {
    await db.close();
  });

  it('creates the row with the BR2.7 defaults when missing', async () => {
    expect(await createGardenSettingsRepository(db).ensure(T0)).toEqual({
      mode: 'normal',
      photoUploadsOpen: false,
      modeChangedAt: T0,
      modeChangedBy: null,
      undoableUntil: null,
      undoSnapshot: null,
      festivalEndedAt: null,
      version: 0,
    });
  });

  it('never changes an existing row on a later start', async () => {
    const repo = createGardenSettingsRepository(db);
    const first = await repo.ensure(T0);
    const saved = await db.transaction((tx) =>
      createGardenSettingsRepository(tx).save(
        { ...values(first), mode: 'festival', modeChangedAt: T1 },
        0,
      ),
    );
    expect(await repo.ensure(new Date('2027-03-01T00:00:00.000Z'))).toEqual(saved);
  });

  it('saves with version + 1 and keeps the undo snapshot', async () => {
    const first = await createGardenSettingsRepository(db).ensure(T0);
    const saved = await db.transaction(async (tx) => {
      const repo = createGardenSettingsRepository(tx);
      const locked = await repo.lockForUpdate();
      if (!locked) throw new Error('no row');
      return repo.save(
        {
          ...values(locked),
          mode: 'festival',
          modeChangedAt: T1,
          undoableUntil: new Date(T1.getTime() + 60_000),
          undoSnapshot: { mode: 'normal', festivalEndedAt: null },
        },
        locked.version,
      );
    });
    expect(saved).toMatchObject({
      mode: 'festival',
      version: first.version + 1,
      undoSnapshot: { mode: 'normal', festivalEndedAt: null },
    });
  });

  it('refuses a save on a version that moved', async () => {
    const first = await createGardenSettingsRepository(db).ensure(T0);
    const repo = createGardenSettingsRepository(db);
    await repo.save({ ...values(first), photoUploadsOpen: true }, 0);
    await expect(
      repo.save({ ...values(first), photoUploadsOpen: false }, 0),
    ).rejects.toBeInstanceOf(GardenSettingsVersionConflict);
  });

  it('returns null from lockForUpdate when the row was never made', async () => {
    expect(
      await db.transaction((tx) => createGardenSettingsRepository(tx).lockForUpdate()),
    ).toBeNull();
  });

  it('serializes two changes: the second reads what the first saved (lock order)', async () => {
    await createGardenSettingsRepository(db).ensure(T0);
    const change = (open: boolean) =>
      db.transaction(async (tx) => {
        const repo = createGardenSettingsRepository(tx);
        const locked = await repo.lockForUpdate();
        if (!locked) throw new Error('no row');
        return repo.save({ ...values(locked), photoUploadsOpen: open }, locked.version);
      });
    const [a, b] = await Promise.all([change(true), change(false)]);
    expect([a.version, b.version].sort()).toEqual([1, 2]);
    const final = await createGardenSettingsRepository(db).ensure(T0);
    expect(final.version).toBe(2);
  });

  it('refuses a mode outside the three at the table', async () => {
    const first = await createGardenSettingsRepository(db).ensure(T0);
    await expect(
      createGardenSettingsRepository(db).save({ ...values(first), mode: 'party' as 'normal' }, 0),
    ).rejects.toMatchObject({ code: '23514' });
  });
});
