import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { err, ok, type Result } from '@contracts/common';
import type { WeddingInfo } from '@contracts/garden-state';
import {
  createGardenOperations,
  type GardenOperations,
} from '../../server/garden/garden-operations';
import { createCapturingLogger, type CapturingLogger } from '../support/capturing-logger';
import { ManualClock } from '../support/manual-clock';
import { createFailingDatabase, createTestDatabase, type TestDatabase } from '../support/test-db';

const WEDDING: WeddingInfo = {
  weddingDate: '2027-02-27',
  venueName: '',
  invitationUrl: '',
  retentionUntil: '2028-02-27',
  deletionContact: '',
};
const ADMIN_A = 'admin-a';
const ADMIN_B = 'admin-b';

interface Sent {
  type: string;
  payload: unknown;
}

describe('GardenOperations service', () => {
  let db: TestDatabase;
  let clock: ManualClock;
  let logger: CapturingLogger;
  let sent: Sent[];
  let publish: (type: string, payload: unknown) => Result<{ sent: number }>;
  let garden: GardenOperations;

  const start = () =>
    createGardenOperations({
      db,
      clock,
      logger,
      weddingInfo: WEDDING,
      channel: { publish: (type, payload) => publish(type, payload) },
    });

  beforeEach(async () => {
    db = await createTestDatabase();
    clock = new ManualClock('2027-02-27T05:00:00.000Z');
    logger = createCapturingLogger();
    sent = [];
    publish = (type, payload) => {
      sent.push({ type, payload });
      return ok({ sent: 2 });
    };
    // Admin rows for the modeChangedBy reference.
    for (const id of [ADMIN_A, ADMIN_B]) {
      await db.query(
        `INSERT INTO admin_account (admin_id, login_id, login_id_key, display_name, password_hash, password_changed_at, created_at)
         VALUES ($1, $1, $1, $1, 'h', now(), now())`,
        [id],
      );
    }
    garden = await start();
  });
  afterEach(async () => {
    await db.close();
  });

  it('sends gardenStateChanged with the end time and mode fields after a real change only', async () => {
    await garden.changeMode(ADMIN_A, 'festival');
    await garden.changeMode(ADMIN_A, 'festival');
    await garden.setPhotoUploadsOpen(ADMIN_A, false);
    expect(sent).toEqual([
      {
        type: 'gardenStateChanged',
        payload: {
          mode: 'festival',
          photoUploadsOpen: false,
          modeChangedAt: '2027-02-27T05:00:00.000Z',
          undoableUntil: '2027-02-27T05:01:00.000Z',
          festivalEndedAt: null,
        },
      },
    ]);
    expect(logger.lines.find((l) => l.obj.event === 'garden.mode_changed')?.obj).toMatchObject({
      adminId: ADMIN_A,
      from: 'normal',
      to: 'festival',
    });
  });

  it('keeps the change when the send fails or throws, and logs garden.state_broadcast_failed', async () => {
    publish = () => err('INVALID_MESSAGE', 'refused');
    expect((await garden.changeMode(ADMIN_A, 'festival')).ok).toBe(true);
    publish = () => {
      throw new Error('socket gone');
    };
    expect((await garden.setPhotoUploadsOpen(ADMIN_A, true)).ok).toBe(true);
    expect(logger.events().filter((e) => e === 'garden.state_broadcast_failed')).toHaveLength(2);
    const reread = await start();
    expect(reread.currentState()).toMatchObject({ mode: 'festival', photoUploadsOpen: true });
  });

  it('two admins at once: one starts the Festival, the other then sees festival and its "end" cancels the start', async () => {
    const [a, b] = await Promise.all([
      garden.changeMode(ADMIN_A, 'festival'),
      garden.changeMode(ADMIN_B, 'normal'),
    ]);
    expect(a).toMatchObject({ ok: true, value: { mode: 'festival' } });
    // Without ordering B would see normal -> normal and change nothing. With it, B
    // sees a Festival started 0 s ago, so the end is a start cancel (BR2.3, BR2.6).
    expect(b).toMatchObject({
      ok: true,
      value: { mode: 'normal', festivalEndedAt: null, undoableUntil: null },
    });
    expect(sent).toHaveLength(2);
  });

  it('undo after another admin ended the Festival undoes that end (BR2.6)', async () => {
    await garden.changeMode(ADMIN_A, 'festival');
    clock.advance(61_000);
    await garden.changeMode(ADMIN_B, 'normal');
    clock.advance(10_000);
    const undone = await garden.undoModeChange(ADMIN_A);
    expect(undone).toMatchObject({ ok: true, value: { mode: 'festival', festivalEndedAt: null } });
    expect(logger.lines.find((l) => l.obj.event === 'garden.mode_undone')?.obj).toMatchObject({
      adminId: ADMIN_A,
      from: 'normal',
      to: 'festival',
      via: 'undo',
    });
  });

  it('an end 59 s after the start is a start cancel: saved, sent, and logged as mode_undone via end (BR2.3)', async () => {
    await garden.changeMode(ADMIN_A, 'festival');
    clock.advance(59_000);
    const cancelled = await garden.changeMode(ADMIN_B, 'normal');
    expect(cancelled).toMatchObject({
      ok: true,
      value: {
        mode: 'normal',
        festivalEndedAt: null,
        undoableUntil: null,
        modeChangedAt: '2027-02-27T05:00:59.000Z',
      },
    });
    expect(sent.at(-1)).toEqual({
      type: 'gardenStateChanged',
      payload: {
        mode: 'normal',
        photoUploadsOpen: false,
        modeChangedAt: '2027-02-27T05:00:59.000Z',
        undoableUntil: null,
        festivalEndedAt: null,
      },
    });
    const line = logger.lines.find((l) => l.obj.event === 'garden.mode_undone')?.obj;
    expect(line).toEqual({
      event: 'garden.mode_undone',
      adminId: ADMIN_B,
      from: 'festival',
      to: 'normal',
      via: 'end',
    });
    expect(logger.events().filter((e) => e === 'garden.mode_changed')).toHaveLength(1);
    // Nothing to undo, and Memory Garden is still closed (no Festival end).
    expect(await garden.undoModeChange(ADMIN_A)).toMatchObject({
      error: { code: 'UNDO_WINDOW_CLOSED' },
    });
    expect(await garden.changeMode(ADMIN_A, 'memory')).toMatchObject({
      error: { code: 'MODE_TRANSITION_NOT_ALLOWED' },
    });
    // A restarted server reads the cancelled state.
    expect((await start()).currentState()).toMatchObject({ mode: 'normal', festivalEndedAt: null });
  });

  it('an end 61 s after the start is a real end, logged as mode_changed', async () => {
    await garden.changeMode(ADMIN_A, 'festival');
    clock.advance(61_000);
    expect(await garden.changeMode(ADMIN_A, 'normal')).toMatchObject({
      ok: true,
      value: { mode: 'normal', festivalEndedAt: '2027-02-27T05:01:01.000Z' },
    });
    expect(logger.events().filter((e) => e === 'garden.mode_changed')).toHaveLength(2);
    expect(logger.events()).not.toContain('garden.mode_undone');
  });

  it('a restarted server reads the saved settings and never resets them', async () => {
    await garden.changeMode(ADMIN_A, 'festival');
    clock.advance(60 * 60 * 1000);
    const restarted = await start();
    expect(restarted.currentState()).toMatchObject({
      mode: 'festival',
      modeChangedAt: '2027-02-27T05:00:00.000Z',
    });
    expect(await restarted.getGardenState()).toEqual({ ok: true, value: restarted.currentState() });
  });

  it('refuses to start when the store cannot be reached (BR2.7)', async () => {
    await expect(
      createGardenOperations({
        db: createFailingDatabase(),
        clock,
        weddingInfo: WEDDING,
        channel: { publish: () => ok({ sent: 0 }) },
      }),
    ).rejects.toThrow();
  });

  it('answers INTERNAL (retryable) when a change cannot reach the store, and keeps the state it had', async () => {
    const before = garden.currentState();
    await db.close();
    expect(await garden.changeMode(ADMIN_A, 'festival')).toMatchObject({
      ok: false,
      error: { code: 'INTERNAL', retryable: true },
    });
    expect(garden.currentState()).toEqual(before);
    expect(sent).toEqual([]);
    db = await createTestDatabase();
  });
});
