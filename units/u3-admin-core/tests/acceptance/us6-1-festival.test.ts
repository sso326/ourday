// US6.1 Festival 켜고 끄기, U3 server rules (AC6.1.1-AC6.1.4)
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GardenState } from '@contracts/garden-state';
import {
  adminCall,
  createAdmin,
  errorCodeOf,
  loginAdmin,
  registerGuest,
  sendHttp,
  startTestServer,
  valueOf,
  type TestServer,
} from '../support/test-server';
import { connectGarden, isType, type GardenTestClient } from '../support/ws-client';

const TEN_SECONDS = 10_000;

async function tableCounts(server: TestServer): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const table of ['guest', 'guest_credential', 'deletion_record']) {
    const r = await server.db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`);
    counts[table] = r.rows[0]?.n ?? -1;
  }
  return counts;
}

function bootMode(html: string): string | undefined {
  const match = html.match(
    /<script id="ourday-boot" type="application\/json">([\s\S]*?)<\/script>/,
  );
  return match?.[1]
    ? (JSON.parse(match[1]) as { gardenState: GardenState }).gardenState.mode
    : undefined;
}

describe('US6.1 Festival 켜고 끄기 (서버 규칙)', () => {
  let server: TestServer;
  let cookie: string;
  let clients: GardenTestClient[];
  const setMode = (to: string, as: string | null = cookie) =>
    adminCall(server, 'POST', '/admin/api/garden/mode', { cookie: as, body: { to } });

  beforeEach(async () => {
    server = await startTestServer({ clockStart: '2027-02-27T04:00:00.000Z' });
    cookie = await loginAdmin(server, await createAdmin(server));
    clients = [];
  });
  afterEach(async () => {
    await Promise.all(clients.map((c) => c.close()));
    await server.close();
  });

  it('AC6.1.1 Given 관리 화면 When Festival 켜기를 누르면 Then 배포 없이 Festival이 켜지고 끄기와 다시 켜기도 같다', async () => {
    expect(valueOf<GardenState>(await setMode('festival')).mode).toBe('festival');
    server.clock.advance(5 * 60_000);
    const ended = valueOf<GardenState>(await setMode('normal'));
    expect(ended).toMatchObject({ mode: 'normal', festivalEndedAt: '2027-02-27T04:05:00.000Z' });
    server.clock.advance(5 * 60_000);
    expect(valueOf<GardenState>(await setMode('festival')).mode).toBe('festival');
  });

  it('AC6.1.1 Given Festival을 켠 지 59초 When 끄기를 누르면 Then 시작이 취소되어 평소 정원이 되고 끝난 시각이 없어 Memory로 바꿀 수 없다 (BR2.3)', async () => {
    expect(valueOf<GardenState>(await setMode('festival')).mode).toBe('festival');
    server.clock.advance(59_000);
    const cancelled = valueOf<GardenState>(await setMode('normal'));
    expect(cancelled).toMatchObject({
      mode: 'normal',
      festivalEndedAt: null,
      undoableUntil: null,
      modeChangedAt: '2027-02-27T04:00:59.000Z',
    });
    const memory = await setMode('memory');
    expect(memory.status).toBe(409);
    expect(errorCodeOf(memory)).toBe('MODE_TRANSITION_NOT_ALLOWED');
    const state = await server.composed.u3.gardenState.getGardenState();
    expect(state.ok && state.value).toMatchObject({ mode: 'normal', festivalEndedAt: null });
  });

  it('AC6.1.1 Given Festival을 켠 지 61초 When 끄기를 누르면 Then 끝내기로 처리되어 끝난 시각과 1분 되돌리기가 생긴다 (BR2.1, BR2.3)', async () => {
    await setMode('festival');
    server.clock.advance(61_000);
    const ended = valueOf<GardenState>(await setMode('normal'));
    expect(ended).toMatchObject({
      mode: 'normal',
      festivalEndedAt: '2027-02-27T04:01:01.000Z',
      undoableUntil: '2027-02-27T04:02:01.000Z',
    });
    expect(valueOf<GardenState>(await setMode('memory')).mode).toBe('memory');
  });

  it('AC6.1.2 Given 정원에 있는 두 기기 When 관리자가 켜거나 끄면 Then 두 기기 모두 새로 고침 없이 10초 안에 바뀐다', async () => {
    for (const name of ['첫째기기', '둘째기기']) {
      const guest = await registerGuest(server, name);
      const client = connectGarden(server, { cookie: guest.cookie });
      clients.push(client);
      await client.waitFor(isType('sessionReady'));
    }
    await setMode('festival');
    for (const client of clients) {
      const message = await client.waitFor(
        (m) => m.type === 'gardenStateChanged' && m.payload?.mode === 'festival',
        TEN_SECONDS,
      );
      expect(message.payload).toMatchObject({ mode: 'festival', photoUploadsOpen: false });
    }
    server.clock.advance(2 * 60_000);
    await setMode('normal');
    for (const client of clients) {
      await client.waitFor(
        (m) => m.type === 'gardenStateChanged' && m.payload?.mode === 'normal',
        TEN_SECONDS,
      );
    }
  });

  it('AC6.1.3 Given Festival을 끈 뒤 When 하객 화면을 보면 Then 평소 정원으로 돌아가 있고 기록은 그대로다', async () => {
    await registerGuest(server, '기록하객');
    const before = await tableCounts(server);
    await setMode('festival');
    server.clock.advance(2 * 60_000);
    await setMode('normal');
    const page = await sendHttp(`${server.baseUrl}/garden`);
    expect(bootMode(page.text)).toBe('normal');
    expect(await tableCounts(server)).toEqual(before);
  });

  it('AC6.1.4 Given 관리자가 아닌 사람 When 켜기·끄기를 직접 호출하면 Then 거절된다', async () => {
    const guest = await registerGuest(server, '아무개');
    for (const as of [null, guest.cookie, 'ourday_admin=guessed-secret']) {
      const result = await setMode('festival', as);
      expect(result.status).toBe(403);
      expect(errorCodeOf(result)).toBe('NOT_ADMIN');
    }
    const state = await server.composed.u3.gardenState.getGardenState();
    expect(state.ok && state.value.mode).toBe('normal');
  });
});
