// C2 garden state (values and change rules owned by U3): read shape, writer results and errors.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gardenStateSchema, type GardenState } from '@contracts/garden-state';
import {
  createAdmin,
  startTestServer,
  type TestAdmin,
  type TestServer,
} from '../support/test-server';

const START = '2027-01-05T03:00:00.000Z';

function valueOf(result: { ok: boolean; value?: GardenState }): GardenState {
  if (!result.ok || !result.value) throw new Error(`expected ok, got ${JSON.stringify(result)}`);
  return result.value;
}

describe('C2 garden state', () => {
  let server: TestServer;
  let admin: TestAdmin;
  const garden = () => server.composed.u3.gardenState;

  beforeEach(async () => {
    server = await startTestServer({
      clockStart: START,
      env: { WEDDING_VENUE_NAME: '정원 웨딩홀', INVITATION_URL: 'https://invite.example/our-day' },
    });
    admin = await createAdmin(server);
  });
  afterEach(async () => {
    await server.close();
  });

  it('reads the starting state with wedding info and no internal fields (BR2.7, BR3.2)', async () => {
    const state = valueOf(await garden().getGardenState());
    expect(gardenStateSchema.parse(state)).toEqual(state);
    expect(Object.keys(state).sort()).toEqual(
      [
        'festivalEndedAt',
        'mode',
        'modeChangedAt',
        'photoUploadsOpen',
        'undoableUntil',
        'weddingInfo',
      ].sort(),
    );
    expect(state).toMatchObject({
      mode: 'normal',
      photoUploadsOpen: false,
      modeChangedAt: START,
      undoableUntil: null,
      festivalEndedAt: null,
      weddingInfo: {
        weddingDate: '2027-02-27',
        venueName: '정원 웨딩홀',
        invitationUrl: 'https://invite.example/our-day',
        retentionUntil: '2028-02-27',
        deletionContact: '',
      },
    });
  });

  it('changeMode normal -> festival returns the new state with a 1-minute undo window', async () => {
    const state = valueOf(await garden().changeMode(admin.adminId, 'festival'));
    expect(state).toMatchObject({
      mode: 'festival',
      modeChangedAt: START,
      undoableUntil: '2027-01-05T03:01:00.000Z',
    });
    expect(Object.keys(state)).not.toContain('modeChangedBy');
    expect(valueOf(await garden().getGardenState())).toEqual(state);
  });

  it('changeMode to the same mode changes nothing and succeeds', async () => {
    const before = valueOf(await garden().getGardenState());
    server.clock.advance(5_000);
    expect(valueOf(await garden().changeMode(admin.adminId, 'normal'))).toEqual(before);
  });

  it('changeMode refuses a path that is not allowed with MODE_TRANSITION_NOT_ALLOWED', async () => {
    await garden().changeMode(admin.adminId, 'festival');
    const result = await garden().changeMode(admin.adminId, 'memory');
    expect(result).toMatchObject({
      ok: false,
      error: { code: 'MODE_TRANSITION_NOT_ALLOWED', retryable: false },
    });
    expect(valueOf(await garden().getGardenState()).mode).toBe('festival');
  });

  it('undoModeChange restores the previous mode within the window, then UNDO_WINDOW_CLOSED', async () => {
    await garden().changeMode(admin.adminId, 'festival');
    server.clock.advance(30_000);
    const undone = valueOf(await garden().undoModeChange(admin.adminId));
    expect(undone).toMatchObject({ mode: 'normal', undoableUntil: null, festivalEndedAt: null });
    expect(await garden().undoModeChange(admin.adminId)).toMatchObject({
      ok: false,
      error: { code: 'UNDO_WINDOW_CLOSED', retryable: false },
    });
  });

  it('setPhotoUploadsOpen switches the value and leaves the mode alone', async () => {
    const opened = valueOf(await garden().setPhotoUploadsOpen(admin.adminId, true));
    expect(opened).toMatchObject({ photoUploadsOpen: true, mode: 'normal', modeChangedAt: START });
    const again = valueOf(await garden().setPhotoUploadsOpen(admin.adminId, true));
    expect(again).toEqual(opened);
  });

  it('every writer refuses an empty adminId with NOT_ADMIN and changes nothing', async () => {
    const before = valueOf(await garden().getGardenState());
    for (const result of [
      await garden().changeMode('', 'festival'),
      await garden().undoModeChange(''),
      await garden().setPhotoUploadsOpen('', true),
      await garden().updateWeddingInfo('', before.weddingInfo),
    ]) {
      expect(result).toMatchObject({ ok: false, error: { code: 'NOT_ADMIN', retryable: false } });
    }
    expect(valueOf(await garden().getGardenState())).toEqual(before);
  });

  it('updateWeddingInfo answers NOT_SUPPORTED in R1 and changes nothing (BR3.4)', async () => {
    const before = valueOf(await garden().getGardenState());
    const result = await garden().updateWeddingInfo(admin.adminId, {
      ...before.weddingInfo,
      venueName: '다른 곳',
    });
    expect(result).toMatchObject({ ok: false, error: { code: 'NOT_SUPPORTED', retryable: false } });
    expect(valueOf(await garden().getGardenState())).toEqual(before);
  });
});
