// US8.2 Delete a guest's records on request (U1 steps: revoke access, delete identity).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DeletionStep } from '@contracts/guest-deletion';
import { registerGuest, startTestServer, type TestServer } from '../support/test-server';
import { connectGarden, isType } from '../support/ws-client';

function guestIdOf(json: unknown): string {
  return (json as { guest: { guestId: string } }).guest.guestId;
}

function step(server: TestServer, id: string): DeletionStep {
  const found = server.module.deletionSteps.find((s) => s.id === id);
  if (!found) throw new Error(`missing step ${id}`);
  return found;
}

describe('US8.2 요청 받은 하객 기록 지우기 (U1 단계)', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  it('AC8.2.2 Given 지운 하객의 닉네임 When 다른 하객이 그 닉네임을 내면 Then 쓸 수 있다', async () => {
    const original = await registerGuest(server, { nickname: '민지' });
    const id = guestIdOf(original.json);
    expect((await registerGuest(server, { nickname: '민지' })).status).toBe(409);

    expect((await step(server, 'identity.revoke-access').deleteOne(id)).ok).toBe(true);
    expect((await step(server, 'identity.delete').deleteOne(id)).ok).toBe(true);
    const reused = await registerGuest(server, { nickname: '민지' });

    expect(reused.status).toBe(201);
    expect(guestIdOf(reused.json)).not.toBe(id);
  });

  it('AC8.2.3 Given 지운 하객이 정원에 있을 때 When 접근을 막으면 Then 다른 하객 화면에서 사라지고 다시 들어오지 못한다', async () => {
    const bad = await registerGuest(server, { nickname: '나쁜이름' });
    const other = await registerGuest(server, { nickname: '하늘' });
    const badId = guestIdOf(bad.json);
    const badClient = connectGarden(server, { cookie: bad.cookie });
    await badClient.waitFor(isType('sessionReady'));
    const watcher = connectGarden(server, { cookie: other.cookie });
    await watcher.waitFor(isType('sessionReady'));

    const revoked = await step(server, 'identity.revoke-access').deleteOne(badId);
    expect(revoked).toEqual({ ok: true, value: { removed: 1 } });

    const notice = await badClient.waitFor(isType('sessionClosed'));
    expect(notice.payload).toEqual({ reason: 'CREDENTIAL_REVOKED' });
    await badClient.closed;
    const left = await watcher.waitFor(
      (m) => m.type === 'presenceLeft' && (m.payload as { guestId: string }).guestId === badId,
    );
    expect(left.payload).toEqual({ guestId: badId });

    const retry = connectGarden(server, { cookie: bad.cookie });
    const refused = await retry.waitFor(isType('sessionClosed'));
    expect(refused.payload).toEqual({ reason: 'NOT_AUTHORIZED' });
    await watcher.close();
  });
});
