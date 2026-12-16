// C2 as the U6 start API uses it (BR5.3): the readiness check first, then
// changeMode(adminId, festival), and U3's answer handed back as it is, refusals included.
import { afterEach, describe, expect, it } from 'vitest';
import { catalogWithout, readsCatalog } from '../support/asset-list';
import { PRODUCTION_ENV } from '../support/env';
import {
  adminCookie,
  changeMode,
  errorCodeOf,
  startFestival,
  startTestServer,
  valueOf,
  type TestServer,
} from '../support/test-server';

let server: TestServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

interface GardenStateBody {
  mode: string;
  modeChangedAt: string | null;
  undoableUntil: string | null;
  festivalEndedAt: string | null;
}

describe('POST /admin/api/festival/start and C2 changeMode', () => {
  it('changes the garden to festival and answers the C2 garden state', async () => {
    server = await startTestServer();
    const { cookie } = await adminCookie(server);
    const result = await startFestival(server, cookie);
    expect(result.status).toBe(200);
    const answered = valueOf<GardenStateBody>(result);
    const state = await server.composed.u3.gardenState.getGardenState();
    expect(state.ok && state.value.mode).toBe('festival');
    expect(answered).toEqual(state.ok ? state.value : null);
    expect(answered.undoableUntil).not.toBeNull();
  });

  it('passes the admin who pressed it to C2 and logs festival.start with result ok', async () => {
    server = await startTestServer();
    const { admin, cookie } = await adminCookie(server);
    await startFestival(server, cookie);
    expect(server.logger.find('festival.start')[0]?.obj).toMatchObject({
      adminId: admin.adminId,
      result: 'ok',
    });
  });

  it('hands back MODE_TRANSITION_NOT_ALLOWED (409) when U3 refuses (Memory Garden)', async () => {
    server = await startTestServer({ clockStart: '2027-02-28T01:00:00.000Z' });
    const { cookie } = await adminCookie(server);
    expect((await changeMode(server, cookie, 'memory')).status).toBe(200);
    const result = await startFestival(server, cookie);
    expect(result.status).toBe(409);
    expect(errorCodeOf(result)).toBe('MODE_TRANSITION_NOT_ALLOWED');
    expect(server.logger.find('festival.start')[0]?.obj).toMatchObject({
      result: 'MODE_TRANSITION_NOT_ALLOWED',
    });
  });

  it('does not call C2 when production is not ready: FESTIVAL_NOT_READY (409), mode unchanged', async () => {
    server = await startTestServer({
      env: PRODUCTION_ENV,
      readCatalog: readsCatalog(catalogWithout('FES-003')),
    });
    const { cookie } = await adminCookie(server);
    const result = await startFestival(server, cookie);
    expect(result.status).toBe(409);
    expect(result.json).toMatchObject({ ok: false, error: { code: 'FESTIVAL_NOT_READY' } });
    expect((result.json as { error: { retryable: boolean } }).error.retryable).toBe(false);
    const state = await server.composed.u3.gardenState.getGardenState();
    expect(state.ok && state.value.mode).toBe('normal');
  });

  it('starting while the Festival is on changes nothing and still answers the state', async () => {
    server = await startTestServer();
    const { cookie } = await adminCookie(server);
    const first = valueOf<GardenStateBody>(await startFestival(server, cookie));
    const again = await startFestival(server, cookie);
    expect(again.status).toBe(200);
    expect(valueOf<GardenStateBody>(again).modeChangedAt).toBe(first.modeChangedAt);
  });
});
