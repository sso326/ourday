import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AVATAR_UPDATE_PATH, guestProfileSchema } from '@contracts/guest-identity';
import { createGuestRepository } from '../../server/identity/guest-repository';
import { registerGuest, sendHttp, startTestServer, TEST_ORIGIN, type TestServer } from '../support/test-server';
import { connectGarden, isType } from '../support/ws-client';

describe('authenticated avatar edits', () => {
  let server: TestServer;
  beforeEach(async () => { server = await startTestServer(); });
  afterEach(async () => { await server.close(); });

  it('persists only the authenticated guest and updates same-room avatars without respawning', async () => {
    const a = await registerGuest(server, { nickname: '민지' });
    const b = await registerGuest(server, { nickname: '준호' });
    const first = guestProfileSchema.parse((a.json as { guest: unknown }).guest);
    const second = guestProfileSchema.parse((b.json as { guest: unknown }).guest);
    const changed = { ...first.avatar, parts: { ...first.avatar.parts, skinTone: 'skin-4' } };
    const self = connectGarden(server, { cookie: a.cookie });
    const observer = connectGarden(server, { cookie: b.cookie });
    await Promise.all([self.waitFor(isType('sessionReady')), observer.waitFor(isType('sessionReady'))]);
    const headers = { 'content-type': 'application/json', origin: TEST_ORIGIN, cookie: a.cookie! };
    const save = (h: Record<string,string>, body: unknown) => sendHttp(server.baseUrl + AVATAR_UPDATE_PATH, { method: 'PATCH', headers: h, body: JSON.stringify(body) });
    expect((await save({ ...headers, origin: 'https://other.test' }, changed)).status).toBe(403);
    expect((await save({ 'content-type': 'application/json', origin: TEST_ORIGIN }, changed)).status).toBe(401);
    expect((await save(headers, { parts: {} })).status).toBe(400);
    const before = server.module.hub.getPresenceSnapshot();
    const saved = await save(headers, { ...changed, guestId: second.guestId });
    expect(saved.status).toBe(200);
    expect(saved.json).toMatchObject({ guest: { guestId: first.guestId, avatar: changed } });
    const packet = await self.waitFor(isType('presenceAvatarChanged'));
    expect(packet.payload).toEqual({ guestId: first.guestId, avatar: changed });
    expect((await observer.waitFor(isType('presenceAvatarChanged'))).payload).toEqual(packet.payload);
    const repo = createGuestRepository(server.db);
    expect((await repo.getById(first.guestId))?.avatar).toEqual(changed);
    expect((await repo.getById(second.guestId))?.avatar).toEqual(second.avatar);
    const after = server.module.hub.getPresenceSnapshot();
    if (before.ok && after.ok) {
      expect(after.value.guests.find((g) => g.guestId === first.guestId)?.position)
        .toEqual(before.value.guests.find((g) => g.guestId === first.guestId)?.position);
    }
    await Promise.all([self.close(), observer.close()]);
  });
});
