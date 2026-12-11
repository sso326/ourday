// C7 runGuestDeletion (execution owned by U3): order, revoke first, stop and resume, skip, twice (BR4.2-BR4.4).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { err, ok, type Result } from '@contracts/common';
import {
  DELETION_STEP_ORDER,
  type DeletionStep,
  type RunGuestDeletion,
} from '@contracts/guest-deletion';
import type { GuestProfile } from '@contracts/guest-identity';
import {
  createDeletionRegistry,
  type DeletionRegistry,
} from '../../server/retention/deletion-registry';
import { createDeletionRecordRepository } from '../../server/retention/deletion-record-repository';
import { createGuestDeletion } from '../../server/retention/guest-deletion';
import { ManualClock } from '../support/manual-clock';
import { createTestDatabase, type TestDatabase } from '../support/test-db';
import { createAdmin, type TestAdmin } from '../support/test-server';

type StepId = keyof typeof DELETION_STEP_ORDER;
type Behaviour = 'ok' | 'fail' | 'throw';

const profile = (guestId: string): GuestProfile => ({
  guestId,
  nickname: '하객',
  avatar: {
    presetId: 'preset-1',
    parts: {
      skinTone: 'a',
      hairStyle: 'a',
      hairColor: 'a',
      outfit: 'a',
      outfitColor: 'a',
      accessory: 'a',
    },
  },
  createdAt: '2027-01-01T00:00:00.000Z',
});

describe('C7 runGuestDeletion', () => {
  let db: TestDatabase;
  let clock: ManualClock;
  let admin: TestAdmin;
  let registry: DeletionRegistry;
  let run: RunGuestDeletion;
  let calls: string[];
  let present: Set<string>;
  let behaviour: Partial<Record<StepId, Behaviour[]>>;

  function step(id: StepId, order: number = DELETION_STEP_ORDER[id]): DeletionStep {
    const act = async (target: string): Promise<Result<{ removed: number }>> => {
      calls.push(`${id}:${target}`);
      const next = behaviour[id]?.shift() ?? 'ok';
      if (next === 'throw') throw new Error('boom');
      if (next === 'fail') return err('STEP_FAILED', `${id} failed`, true);
      if (id === 'identity.delete') {
        if (target === '*') present.clear();
        else present.delete(target);
      }
      return ok({ removed: 1 });
    };
    return { id, order, deleteOne: (guestId) => act(guestId), deleteAll: () => act('*') };
  }

  function registerAll(ids: StepId[]): void {
    for (const id of ids) expect(registry.registerDeletionStep(step(id)).ok).toBe(true);
  }

  async function record(deletionId: string) {
    const found = await createDeletionRecordRepository(db).getById(deletionId);
    if (!found) throw new Error('record not found');
    return found;
  }

  beforeEach(async () => {
    db = await createTestDatabase();
    clock = new ManualClock('2027-01-05T03:00:00.000Z');
    admin = await createAdmin({ db, clock });
    registry = createDeletionRegistry();
    calls = [];
    present = new Set(['g1', 'g2']);
    behaviour = {};
    run = createGuestDeletion({
      db,
      clock,
      registry,
      guests: {
        getGuest: async (guestId) =>
          present.has(guestId) ? ok(profile(guestId)) : err('NOT_FOUND', 'guest not found'),
      },
    });
  });
  afterEach(async () => {
    await db.close();
  });

  const one = (guestId: string, requestedOn: string | null = '2027-01-04') => ({
    adminId: admin.adminId,
    scope: 'one' as const,
    guestId,
    requestedOn,
  });

  it('runs the registered steps by order, whatever the registration order, and completes', async () => {
    registerAll([
      'identity.delete',
      'photos.photos',
      'identity.revoke-access',
      'records.flowers-messages',
    ]);
    const result = await run(one('g1'));
    expect(calls).toEqual([
      'identity.revoke-access:g1',
      'records.flowers-messages:g1',
      'photos.photos:g1',
      'identity.delete:g1',
    ]);
    if (!result.ok) throw new Error(result.error.code);
    expect(result.value.stepsDone).toEqual([
      'identity.revoke-access',
      'records.flowers-messages',
      'photos.photos',
      'identity.delete',
    ]);
    const saved = await record(result.value.deletionId);
    expect(saved).toMatchObject({
      scope: 'one',
      subjectGuestId: 'g1',
      requestedOn: '2027-01-04',
      performedBy: admin.adminId,
      failedStep: null,
      overSevenDays: false,
    });
    expect(saved.completedAt?.toISOString()).toBe('2027-01-05T03:00:00.000Z');
  });

  it('does not run any later step when revoke-access fails', async () => {
    registerAll(['identity.revoke-access', 'identity.delete']);
    behaviour['identity.revoke-access'] = ['fail'];
    const result = await run(one('g1'));
    expect(result).toMatchObject({ ok: false, error: { code: 'STEP_FAILED', retryable: true } });
    if (result.ok) return;
    expect(result.error.message).toContain('identity.revoke-access');
    expect(calls).toEqual(['identity.revoke-access:g1']);
  });

  it('stops at a failing step, keeps finished steps, and resumes the same deletionId', async () => {
    registerAll(['identity.revoke-access', 'records.flowers-messages', 'identity.delete']);
    behaviour['records.flowers-messages'] = ['throw'];
    const first = await run(one('g1', '2027-01-03'));
    expect(first).toMatchObject({ ok: false, error: { code: 'STEP_FAILED' } });
    const [open] = await createDeletionRecordRepository(db).listRecent(10);
    expect(open).toMatchObject({
      stepsDone: ['identity.revoke-access'],
      failedStep: 'records.flowers-messages',
      completedAt: null,
    });

    calls = [];
    clock.advance(60_000);
    const second = await run(one('g1', null));
    if (!second.ok) throw new Error(second.error.code);
    expect(second.value.deletionId).toBe(open?.deletionId);
    expect(calls).toEqual(['records.flowers-messages:g1', 'identity.delete:g1']);
    expect(await record(second.value.deletionId)).toMatchObject({
      stepsDone: ['identity.revoke-access', 'records.flowers-messages', 'identity.delete'],
      failedStep: null,
      requestedOn: '2027-01-03',
    });
  });

  it('skips steps that are not registered, records them in stepsSkipped by order, and still completes', async () => {
    registerAll(['identity.delete', 'identity.revoke-access']);
    const result = await run(one('g2'));
    if (!result.ok) throw new Error(result.error.code);
    expect(result.value.stepsDone).toEqual(['identity.revoke-access', 'identity.delete']);
    // The C7 result shape is unchanged: stepsSkipped lives in the record and U3's admin API only.
    expect(Object.keys(result.value).sort()).toEqual(['deletionId', 'stepsDone']);
    const saved = await record(result.value.deletionId);
    expect(saved.completedAt).not.toBeNull();
    expect(saved.stepsSkipped).toEqual(['records.flowers-messages', 'photos.photos']);
    expect(saved.stepsDone).not.toContain('records.flowers-messages');
  });

  it('leaves stepsSkipped empty when every known step is registered', async () => {
    registerAll([
      'photos.photos',
      'identity.delete',
      'records.flowers-messages',
      'identity.revoke-access',
    ]);
    const result = await run(one('g1'));
    if (!result.ok) throw new Error(result.error.code);
    expect(Object.keys(result.value).sort()).toEqual(['deletionId', 'stepsDone']);
    expect((await record(result.value.deletionId)).stepsSkipped).toEqual([]);
  });

  it('records stepsSkipped only when the run completes, not when it stops at a failing step', async () => {
    registerAll(['identity.revoke-access', 'identity.delete']);
    behaviour['identity.delete'] = ['fail'];
    const first = await run(one('g1'));
    expect(first).toMatchObject({ ok: false, error: { code: 'STEP_FAILED' } });
    const [open] = await createDeletionRecordRepository(db).listRecent(10);
    expect(open).toMatchObject({ completedAt: null, stepsSkipped: [] });
    const second = await run(one('g1'));
    if (!second.ok) throw new Error(second.error.code);
    expect((await record(second.value.deletionId)).stepsSkipped).toEqual([
      'records.flowers-messages',
      'photos.photos',
    ]);
  });

  it('refuses a step whose order differs from DELETION_STEP_ORDER, an unknown id, and a duplicate', () => {
    expect(registry.registerDeletionStep(step('identity.delete', 5))).toMatchObject({
      ok: false,
      error: { code: 'INVALID_STEP_ORDER' },
    });
    const unknown = { ...step('identity.delete'), id: 'other.thing' };
    expect(registry.registerDeletionStep(unknown)).toMatchObject({
      ok: false,
      error: { code: 'INVALID_STEP_ORDER' },
    });
    expect(registry.registerDeletionStep(step('identity.delete')).ok).toBe(true);
    expect(registry.registerDeletionStep(step('identity.delete'))).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE_STEP' },
    });
  });

  it('answers NOT_FOUND for a second deletion of the same guest and for an unknown guest', async () => {
    registerAll(['identity.revoke-access', 'identity.delete']);
    expect((await run(one('g1'))).ok).toBe(true);
    calls = [];
    expect(await run(one('g1'))).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
    expect(await run(one('nobody'))).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
    expect(calls).toEqual([]);
  });

  it('checks the input: NOT_ADMIN, INVALID_INPUT for scope/guestId mismatch or a future date', async () => {
    registerAll(['identity.revoke-access', 'identity.delete']);
    expect(await run({ ...one('g1'), adminId: '' })).toMatchObject({
      ok: false,
      error: { code: 'NOT_ADMIN' },
    });
    for (const input of [
      { ...one('g1'), guestId: null },
      { ...one('g1'), scope: 'all' as const },
      one('g1', '2027-01-06'),
      one('g1', '2027/01/04'),
    ]) {
      expect(await run(input)).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } });
    }
    expect(calls).toEqual([]);
  });

  it('scope all runs every deleteAll in order', async () => {
    registerAll(['identity.delete', 'identity.revoke-access']);
    const result = await run({
      adminId: admin.adminId,
      scope: 'all',
      guestId: null,
      requestedOn: null,
    });
    if (!result.ok) throw new Error(result.error.code);
    expect(calls).toEqual(['identity.revoke-access:*', 'identity.delete:*']);
    expect(await record(result.value.deletionId)).toMatchObject({
      scope: 'all',
      subjectGuestId: null,
      requestedOn: null,
    });
  });
});
