// US8.2 요청 받은 하객 기록 지우기, U3 execution with U1's real steps (AC8.2.1-AC8.2.4)
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCall,
  createAdmin,
  errorCodeOf,
  loginAdmin,
  registerGuest,
  sendHttp,
  startTestServer,
  TEST_ORIGIN,
  valueOf,
  type TestServer,
} from '../support/test-server';
import { connectGarden, isType, type GardenTestClient } from '../support/ws-client';

interface DeletionView {
  deletionId: string;
  subjectGuestId: string | null;
  requestedOn: string | null;
  completedAt: string | null;
  overSevenDays: boolean;
  stepsDone: string[];
  stepsSkipped: string[];
}

/**
 * The composed server now carries U4's real `records.flowers-messages` step (order 40);
 * U5's photo step is not composed yet. Skipping two steps in order is checked at the C7
 * level (tests/contracts/c7-run-deletion.test.ts).
 */
const NOT_YET_REGISTERED = ['photos.photos'];
/** The steps the composed server runs, in C7 order. */
const COMPOSED_STEPS = ['identity.revoke-access', 'records.flowers-messages', 'identity.delete'];

describe('US8.2 요청 받은 하객 기록 지우기', () => {
  let server: TestServer;
  let cookie: string;
  let clients: GardenTestClient[];
  const remove = (guestId: string, requestedOn: string | null) =>
    adminCall(server, 'POST', '/admin/api/deletions', { cookie, body: { guestId, requestedOn } });
  const guestIds = async () =>
    valueOf<{ guests: Array<{ guestId: string }> }>(
      await adminCall(server, 'GET', '/admin/api/guests', { cookie }),
    ).guests.map((g) => g.guestId);

  beforeEach(async () => {
    // 2027-01-12 12:00 Korea time.
    server = await startTestServer({ clockStart: '2027-01-12T03:00:00.000Z' });
    cookie = await loginAdmin(server, await createAdmin(server));
    clients = [];
  });
  afterEach(async () => {
    await Promise.all(clients.map((c) => c.close()));
    await server.close();
  });

  it('AC8.2.1 Given 관리 화면의 하객 목록 When 한 하객을 지우면 Then 그 하객의 기록이 화면과 저장소에서 사라진다', async () => {
    const target = await registerGuest(server, '지울하객');
    const keep = await registerGuest(server, '남을하객');
    expect((await guestIds()).sort()).toEqual([target.guestId, keep.guestId].sort());

    const result = await remove(target.guestId, '2027-01-10');
    expect(result.status).toBe(200);
    expect(valueOf<{ stepsDone: string[] }>(result).stepsDone).toEqual(COMPOSED_STEPS);
    expect(await guestIds()).toEqual([keep.guestId]);
    const rows = await server.db.query<{ n: number }>(
      'SELECT (SELECT count(*) FROM guest WHERE guest_id = $1) + (SELECT count(*) FROM guest_credential WHERE guest_id = $1) AS n',
      [target.guestId],
    );
    expect(Number(rows.rows[0]?.n)).toBe(0);
    // The deleted guest's browser no longer gets in.
    const page = await sendHttp(`${server.baseUrl}/garden`, { headers: { cookie: target.cookie } });
    expect(page.text).toContain('"guest":null');
  });

  it('AC8.2.2 Given 지운 하객의 닉네임 When 다른 하객이 그 닉네임을 내면 Then 쓸 수 있다', async () => {
    const target = await registerGuest(server, '민지');
    await expect(registerGuest(server, '민지')).rejects.toThrow(/409/);
    expect((await remove(target.guestId, null)).status).toBe(200);
    const again = await registerGuest(server, '민지');
    expect(again.guestId).not.toBe(target.guestId);
  });

  it('AC8.2.3 Given 부적절한 닉네임을 쓰는 하객 When 관리자가 그 하객을 지우면 Then 다른 하객 화면에서 그 닉네임과 아바타가 사라진다', async () => {
    const bad = await registerGuest(server, '나쁜이름');
    const other = await registerGuest(server, '하늘');
    const badClient = connectGarden(server, { cookie: bad.cookie });
    clients.push(badClient);
    await badClient.waitFor(isType('sessionReady'));
    const watcher = connectGarden(server, { cookie: other.cookie });
    clients.push(watcher);
    await watcher.waitFor(isType('sessionReady'));

    expect((await remove(bad.guestId, null)).status).toBe(200);

    const left = await watcher.waitFor(
      (m) => m.type === 'presenceLeft' && m.payload?.guestId === bad.guestId,
    );
    expect(left.payload).toEqual({ guestId: bad.guestId });
    expect((await badClient.waitFor(isType('sessionClosed'))).payload).toEqual({
      reason: 'CREDENTIAL_REVOKED',
    });
  });

  it('AC8.2.4 Given 삭제 요청을 받은 날 When 삭제를 마치면 Then 두 날짜가 남고 7일 넘김이 표시된다', async () => {
    const onTime = await registerGuest(server, '제때');
    const late = await registerGuest(server, '늦게');
    expect((await remove(onTime.guestId, '2027-01-05')).status).toBe(200); // 7 days
    expect((await remove(late.guestId, '2027-01-04')).status).toBe(200); // 8 days

    const { records } = valueOf<{ records: DeletionView[] }>(
      await adminCall(server, 'GET', '/admin/api/deletions', { cookie }),
    );
    const byGuest = new Map(records.map((r) => [r.subjectGuestId, r]));
    expect(byGuest.get(onTime.guestId)).toMatchObject({
      requestedOn: '2027-01-05',
      completedAt: '2027-01-12T03:00:00.000Z',
      overSevenDays: false,
    });
    expect(byGuest.get(late.guestId)).toMatchObject({
      requestedOn: '2027-01-04',
      overSevenDays: true,
    });
    for (const r of records) expect(JSON.stringify(r)).not.toMatch(/제때|늦게/);
  });

  it('AC8.2.1 Given 사진 단계가 아직 없는 서버 When 하객을 지우면 Then 건너뛴 단계가 기록되고 응답과 지운 기록 목록에 보인다 (BR4.2)', async () => {
    const target = await registerGuest(server, '건너뜀하객');
    const result = await remove(target.guestId, null);
    expect(result.status).toBe(200);
    const done = valueOf<{ deletionId: string; stepsDone: string[]; stepsSkipped: string[] }>(
      result,
    );
    expect(done.stepsDone).toEqual(COMPOSED_STEPS);
    expect(done.stepsSkipped).toEqual(NOT_YET_REGISTERED);

    const saved = await server.db.query<{ steps_skipped: string[]; completed_at: unknown }>(
      'SELECT steps_skipped, completed_at FROM deletion_record WHERE deletion_id = $1',
      [done.deletionId],
    );
    expect(saved.rows[0]?.steps_skipped).toEqual(NOT_YET_REGISTERED);
    expect(saved.rows[0]?.completed_at).not.toBeNull();

    const { records } = valueOf<{ records: DeletionView[] }>(
      await adminCall(server, 'GET', '/admin/api/deletions', { cookie }),
    );
    expect(records.find((r) => r.deletionId === done.deletionId)).toMatchObject({
      completedAt: '2027-01-12T03:00:00.000Z',
      stepsSkipped: NOT_YET_REGISTERED,
    });
    expect(
      server.logger.lines.find((l) => l.obj.event === 'deletion.completed')?.obj,
    ).toMatchObject({ deletionId: done.deletionId, stepsSkipped: NOT_YET_REGISTERED });
  });

  it('AC8.2.1 Given 모든 삭제 단계가 등록된 서버 When 하객을 지우면 Then 건너뛴 단계는 빈 목록이다 (BR4.2)', async () => {
    // U4's real step is already composed; only U5's photo step is stood in for here.
    const ran: string[] = [];
    for (const [id, order] of [['photos.photos', 50]] as const) {
      const registered = server.composed.u3.deletionRegistry.registerDeletionStep({
        id,
        order,
        deleteOne: async (guestId) => {
          ran.push(`${id}:${guestId}`);
          return { ok: true, value: { removed: 0 } };
        },
        deleteAll: async () => ({ ok: true, value: { removed: 0 } }),
      });
      expect(registered.ok).toBe(true);
    }
    const target = await registerGuest(server, '모두등록');
    const done = valueOf<{ deletionId: string; stepsDone: string[]; stepsSkipped: string[] }>(
      await remove(target.guestId, null),
    );
    expect(done.stepsDone).toEqual([
      'identity.revoke-access',
      'records.flowers-messages',
      'photos.photos',
      'identity.delete',
    ]);
    expect(done.stepsSkipped).toEqual([]);
    expect(ran).toEqual([`photos.photos:${target.guestId}`]);
    const { records } = valueOf<{ records: DeletionView[] }>(
      await adminCall(server, 'GET', '/admin/api/deletions', { cookie }),
    );
    expect(records.find((r) => r.deletionId === done.deletionId)?.stepsSkipped).toEqual([]);
  });

  it('AC8.2.4 Given 오늘보다 뒤의 요청일 When 지우려 하면 Then 거절되고 아무것도 지워지지 않는다', async () => {
    const guest = await registerGuest(server, '내일하객');
    const result = await adminCall(server, 'POST', '/admin/api/deletions', {
      cookie,
      origin: TEST_ORIGIN,
      body: { guestId: guest.guestId, requestedOn: '2027-01-13' },
    });
    expect(result.status).toBe(400);
    expect(errorCodeOf(result)).toBe('INVALID_INPUT');
    expect(await guestIds()).toEqual([guest.guestId]);
  });
});
