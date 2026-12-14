// US2.4 같은 브라우저 재입장 (AC2.4.1~AC2.4.3), through the composed server.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  readBoot,
  registerGuest,
  sendHttp,
  setCookies,
  startTestServer,
  type TestServer,
} from '../support/test-server';

describe('US2.4 same browser comes back', () => {
  let server: TestServer;

  beforeAll(async () => {
    server = await startTestServer();
  });
  afterAll(async () => {
    await server.close();
  });

  it('AC2.4.1 Given a guest who took part, When the same browser opens the link, Then the page carries that guest', async () => {
    const guest = await registerGuest(server, '다시민지');
    const page = await sendHttp(`${server.baseUrl}/garden`, { headers: { cookie: guest.cookie } });
    expect(page.status).toBe(200);
    const boot = readBoot(page.text);
    expect(boot.guest).toMatchObject({ guestId: guest.guestId, nickname: '다시민지' });
    expect(boot.gardenState?.weddingInfo.weddingDate).toBe('2027-02-27');
  });

  it('AC2.4.2 Given no cookie (storage cleared, no code), When the link opens, Then there is no guest (new guest)', async () => {
    await registerGuest(server, '지운저장');
    const page = await sendHttp(`${server.baseUrl}/garden`);
    expect(page.status).toBe(200);
    expect(readBoot(page.text).guest).toBeNull();
    expect(setCookies(page)).toEqual([]);
  });

  it('AC2.4.3 Given a guest the admins removed, When that browser opens the link, Then no guest and the cookie is cleared', async () => {
    const guest = await registerGuest(server, '지운하객');
    const revoked = await server.composed.u1.identity.revokeCredentials(guest.guestId);
    expect(revoked).toMatchObject({ ok: true });
    const page = await sendHttp(`${server.baseUrl}/garden`, { headers: { cookie: guest.cookie } });
    expect(page.status).toBe(200);
    const boot = readBoot(page.text);
    expect(boot.guest).toBeNull();
    expect(page.text).not.toContain('지운하객');
    expect(setCookies(page).some((c) => /^ourday_guest=;/.test(c) && /Max-Age=0/.test(c))).toBe(
      true,
    );
  });
});
