import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { err, ok, type Result } from '@contracts/common';
import type { DeletionStep, RunGuestDeletion } from '@contracts/guest-deletion';
import type { GuestProfile } from '@contracts/guest-identity';
import { createDeletionRegistry } from '../../server/retention/deletion-registry';
import { createDeletionRecordRepository } from '../../server/retention/deletion-record-repository';
import {
  createGuestDeletion,
  createGuestDeletionRunner,
  skippedStepIds,
  toRunGuestDeletion,
} from '../../server/retention/guest-deletion';
import { createCapturingLogger, type CapturingLogger } from '../support/capturing-logger';
import { ManualClock } from '../support/manual-clock';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

const NICKNAME = '비밀닉네임';
const ADMIN = 'admin-a';

const profile = (guestId: string): GuestProfile => ({
  guestId,
  nickname: NICKNAME,
  avatar: {
    presetId: 'p',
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

describe('runGuestDeletion service', () => {
  let db: TestDatabase;
  let clock: ManualClock;
  let logger: CapturingLogger;
  let present: Set<string>;
  let calls: string[];
  let getGuest: (id: string) => Promise<Result<GuestProfile>>;
  let run: RunGuestDeletion;
  let registry: ReturnType<typeof createDeletionRegistry>;

  function slowStep(id: 'identity.revoke-access' | 'identity.delete', order: number): DeletionStep {
    const act = async (target: string) => {
      calls.push(`${id}:${target}`);
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (id === 'identity.delete') present.delete(target);
      return ok({ removed: 1 });
    };
    return { id, order, deleteOne: act, deleteAll: () => act('*') };
  }

  beforeEach(async () => {
    db = await createTestDatabase();
    clock = new ManualClock('2027-01-12T03:00:00.000Z');
    logger = createCapturingLogger();
    present = new Set(['g1', 'g2']);
    calls = [];
    getGuest = async (id) => (present.has(id) ? ok(profile(id)) : err('NOT_FOUND', 'no guest'));
    await db.query(
      `INSERT INTO admin_account (admin_id, login_id, login_id_key, display_name, password_hash, password_changed_at, created_at)
       VALUES ($1, $1, $1, $1, 'h', now(), now())`,
      [ADMIN],
    );
    registry = createDeletionRegistry();
    registry.registerDeletionStep(slowStep('identity.revoke-access', 10));
    registry.registerDeletionStep(slowStep('identity.delete', 90));
    run = createGuestDeletion({
      db,
      clock,
      logger,
      registry,
      guests: { getGuest: (id) => getGuest(id) },
    });
  });
  afterEach(async () => {
    await db.close();
  });

  const one = (guestId: string, requestedOn: string | null = '2027-01-10') => ({
    adminId: ADMIN,
    scope: 'one' as const,
    guestId,
    requestedOn,
  });

  it('runs each step once when the same guest is deleted twice at the same time', async () => {
    const [first, second] = await Promise.all([run(one('g1')), run(one('g1'))]);
    expect(first.ok).toBe(true);
    expect(second).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
    expect(calls).toEqual(['identity.revoke-access:g1', 'identity.delete:g1']);
  });

  it('runs two different guests independently', async () => {
    const results = await Promise.all([run(one('g1')), run(one('g2'))]);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(calls.filter((c) => c.endsWith('g1'))).toHaveLength(2);
    expect(calls.filter((c) => c.endsWith('g2'))).toHaveLength(2);
  });

  it('marks a request older than seven days (Korea time) and keeps an empty date as not over', async () => {
    const late = await run(one('g1', '2027-01-04'));
    const none = await run(one('g2', null));
    if (!late.ok || !none.ok) throw new Error('expected ok');
    const repo = createDeletionRecordRepository(db);
    expect((await repo.getById(late.value.deletionId))?.overSevenDays).toBe(true);
    expect(await repo.getById(none.value.deletionId)).toMatchObject({
      overSevenDays: false,
      requestedOn: null,
    });
  });

  it('logs ids and step ids only, never the nickname', async () => {
    await run(one('g1'));
    expect(logger.events()).toEqual([
      'deletion.started',
      'deletion.step_done',
      'deletion.step_done',
      'deletion.completed',
    ]);
    expect(JSON.stringify(logger.lines)).not.toContain(NICKNAME);
    expect(logger.lines[0]?.obj).toMatchObject({
      subjectGuestId: 'g1',
      scope: 'one',
      adminId: ADMIN,
    });
  });

  it('passes an identity lookup failure through as INTERNAL and opens no record', async () => {
    getGuest = async () => err('INTERNAL', 'db down', true);
    expect(await run(one('g1'))).toMatchObject({
      ok: false,
      error: { code: 'INTERNAL', retryable: true },
    });
    expect(await createDeletionRecordRepository(db).listRecent(10)).toEqual([]);
    expect(calls).toEqual([]);
  });

  it('resumes an open record even when the guest can no longer be read', async () => {
    const repo = createDeletionRecordRepository(db);
    await repo.insert({
      deletionId: 'd-open',
      scope: 'one',
      subjectGuestId: 'g1',
      requestedOn: '2027-01-11',
      startedAt: clock.now(),
      performedBy: ADMIN,
      overSevenDays: false,
    });
    await repo.markStepDone('d-open', 'identity.revoke-access');
    getGuest = async () => err('NOT_FOUND', 'blocked');
    expect(await run(one('g1'))).toEqual({
      ok: true,
      value: { deletionId: 'd-open', stepsDone: ['identity.revoke-access', 'identity.delete'] },
    });
    expect(calls).toEqual(['identity.delete:g1']);
  });

  describe('skipped steps (BR4.2)', () => {
    const runner = () =>
      createGuestDeletionRunner({
        db,
        clock,
        logger,
        registry,
        guests: { getGuest: (id) => getGuest(id) },
      });

    it('the runner gives stepsSkipped by order and logs it with deletion.completed', async () => {
      const outcome = await runner()(one('g1'));
      if (!outcome.ok) throw new Error(outcome.error.code);
      expect(outcome.value).toEqual({
        deletionId: outcome.value.deletionId,
        stepsDone: ['identity.revoke-access', 'identity.delete'],
        stepsSkipped: ['records.flowers-messages', 'photos.photos'],
      });
      const completed = logger.lines.find((l) => l.obj.event === 'deletion.completed');
      expect(completed?.obj).toMatchObject({
        deletionId: outcome.value.deletionId,
        stepsDone: ['identity.revoke-access', 'identity.delete'],
        stepsSkipped: ['records.flowers-messages', 'photos.photos'],
      });
      expect(JSON.stringify(logger.lines)).not.toContain(NICKNAME);
    });

    it('the C7 view of the same runner keeps the contract shape and shares its queue', async () => {
      const shared = runner();
      const c7 = toRunGuestDeletion(shared);
      const [viaAdmin, viaC7] = await Promise.all([shared(one('g1')), c7(one('g1'))]);
      expect(viaAdmin.ok).toBe(true);
      expect(viaC7).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
      expect(calls).toEqual(['identity.revoke-access:g1', 'identity.delete:g1']);
      const second = await c7(one('g2'));
      if (!second.ok) throw new Error(second.error.code);
      expect(Object.keys(second.value).sort()).toEqual(['deletionId', 'stepsDone']);
    });

    it('a failed run reports no skipped steps; errors pass through the C7 view unchanged', async () => {
      getGuest = async () => err('INTERNAL', 'db down', true);
      const viaRunner = await runner()(one('g1'));
      const viaC7 = await toRunGuestDeletion(runner())(one('g1'));
      expect(viaRunner).toEqual(viaC7);
      expect(logger.events()).not.toContain('deletion.completed');
    });

    it('skippedStepIds lists unregistered known steps by order, minus steps already done', () => {
      const registered = registry.steps();
      expect(skippedStepIds(registered, [])).toEqual(['records.flowers-messages', 'photos.photos']);
      // A step done in an earlier run that is no longer registered is done, not skipped.
      expect(skippedStepIds(registered, ['photos.photos'])).toEqual(['records.flowers-messages']);
      expect(skippedStepIds([], [])).toEqual([
        'identity.revoke-access',
        'records.flowers-messages',
        'photos.photos',
        'identity.delete',
      ]);
    });
  });
});
