// US7.1 정원을 Memory Garden으로 바꾸기, U3 server rules (AC7.1.1-AC7.1.3)
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GardenState } from '@contracts/garden-state';
import {
  adminCall,
  createAdmin,
  errorCodeOf,
  loginAdmin,
  registerGuest,
  startTestServer,
  valueOf,
  type TestServer,
} from '../support/test-server';
import { connectGarden, type GardenTestClient } from '../support/ws-client';

async function guestCount(server: TestServer): Promise<number> {
  const r = await server.db.query<{ n: number }>('SELECT count(*)::int AS n FROM guest');
  return r.rows[0]?.n ?? -1;
}

describe('US7.1 정원을 Memory Garden으로 바꾸기 (서버 규칙)', () => {
  let server: TestServer;
  let cookie: string;
  let client: GardenTestClient | null;
  const setMode = (to: string, as: string | null = cookie) =>
    adminCall(server, 'POST', '/admin/api/garden/mode', { cookie: as, body: { to } });

  beforeEach(async () => {
    // The day after the wedding, Korea time.
    server = await startTestServer({ clockStart: '2027-02-28T01:00:00.000Z' });
    cookie = await loginAdmin(server, await createAdmin(server));
    client = null;
  });
  afterEach(async () => {
    await client?.close();
    await server.close();
  });

  it('AC7.1.1 Given 관리 화면 When Memory Garden으로 바꾸면 Then 하객 화면이 Memory Garden으로 바뀐다', async () => {
    const guest = await registerGuest(server, '추억하객');
    client = connectGarden(server, { cookie: guest.cookie });
    await client.waitFor((m) => m.type === 'sessionReady');

    const state = valueOf<GardenState>(await setMode('memory'));
    expect(state).toMatchObject({ mode: 'memory', undoableUntil: null });
    const message = await client.waitFor(
      (m) => m.type === 'gardenStateChanged' && m.payload?.mode === 'memory',
      10_000,
    );
    expect(message.payload).toMatchObject({ mode: 'memory', undoableUntil: null });
    // There is no way back from Memory Garden (BR2.2).
    const back = await setMode('normal');
    expect(back.status).toBe(409);
    expect(errorCodeOf(back)).toBe('MODE_TRANSITION_NOT_ALLOWED');
    const undo = await adminCall(server, 'POST', '/admin/api/garden/mode/undo', { cookie });
    expect(errorCodeOf(undo)).toBe('UNDO_WINDOW_CLOSED');
  });

  it('AC7.1.2 Given 관리자가 아닌 사람 When 전환 기능을 직접 호출하면 Then 거절된다', async () => {
    const guest = await registerGuest(server, '보통하객');
    for (const as of [null, guest.cookie]) {
      const result = await setMode('memory', as);
      expect(result.status).toBe(403);
      expect(errorCodeOf(result)).toBe('NOT_ADMIN');
    }
    const state = await server.composed.u3.gardenState.getGardenState();
    expect(state.ok && state.value.mode).toBe('normal');
  });

  it('AC7.1.3 Given 바꾼 뒤 When 기록을 세면 Then 바꾸기 전과 수가 같다', async () => {
    await registerGuest(server, '하나');
    await registerGuest(server, '둘째');
    const before = await guestCount(server);
    expect(valueOf<GardenState>(await setMode('memory')).mode).toBe('memory');
    expect(await guestCount(server)).toBe(before);
    const list = valueOf<{ guests: unknown[] }>(
      await adminCall(server, 'GET', '/admin/api/guests', { cookie }),
    );
    expect(list.guests).toHaveLength(before);
  });
});
