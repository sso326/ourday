// US2.5 복구 코드 (AC2.5.1~AC2.5.4), through the composed server.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RECOVERY_CODE_PATTERN } from '../support/fixtures';
import {
  cookieFrom,
  errorCodeOf,
  issueRecoveryCode,
  readBoot,
  registerGuest,
  resumeWithCode,
  sendHttp,
  startTestServer,
  type TestServer,
} from '../support/test-server';

describe('US2.5 recovery code', () => {
  let server: TestServer;

  beforeAll(async () => {
    server = await startTestServer();
  });
  afterAll(async () => {
    await server.close();
  });

  it('AC2.5.1 Given a guest who finished taking part, When they ask for a code, Then they get the code and its number', async () => {
    const guest = await registerGuest(server, '코드받기');
    const issued = await issueRecoveryCode(server, { cookie: guest.cookie });
    expect(issued.status).toBe(200);
    expect(issued.headers['cache-control']).toBe('no-store');
    const body = issued.json as { code: string; credentialId: string };
    expect(body.code).toMatch(RECOVERY_CODE_PATTERN);
    expect(typeof body.credentialId).toBe('string');
    expect(body.credentialId.length).toBeGreaterThan(0);
  });

  it('AC2.5.2 Given the code format, When codes are made, Then each is 8 upper-case letters/digits without 0, O, 1, I', async () => {
    const guest = await registerGuest(server, '형식보기');
    for (let i = 0; i < 5; i += 1) {
      const issued = await issueRecoveryCode(server, { cookie: guest.cookie });
      expect((issued.json as { code: string }).code).toMatch(RECOVERY_CODE_PATTERN);
    }
  });

  it('AC2.5.3 Given the code, When another browser with no cookie enters it, Then it continues as the same guest and both browsers keep working', async () => {
    const guest = await registerGuest(server, '이어하기');
    const code = (
      (await issueRecoveryCode(server, { cookie: guest.cookie })).json as { code: string }
    ).code;

    const typed = `${code.slice(0, 4)}-${code.slice(4)}`.toLowerCase();
    const resumed = await resumeWithCode(server, typed);
    expect(resumed.status).toBe(200);
    expect(resumed.json).toMatchObject({ guest: { guestId: guest.guestId, nickname: '이어하기' } });
    const newCookie = cookieFrom(resumed, 'ourday_guest');
    expect(newCookie).not.toBeNull();
    expect(newCookie).not.toBe(guest.cookie);

    const onNewDevice = await sendHttp(`${server.baseUrl}/garden`, {
      headers: { cookie: newCookie ?? '' },
    });
    expect(readBoot(onNewDevice.text).guest).toMatchObject({ guestId: guest.guestId });
    // BR4.4: the first browser still comes back as the same guest.
    const onOldDevice = await sendHttp(`${server.baseUrl}/garden`, {
      headers: { cookie: guest.cookie },
    });
    expect(readBoot(onOldDevice.text).guest).toMatchObject({ guestId: guest.guestId });
    // BR4.4: the code keeps working.
    expect((await resumeWithCode(server, code)).status).toBe(200);
  });

  it('AC2.5.4 Given a wrong code, When it is entered, Then it is refused as INVALID_CODE', async () => {
    const guest = await registerGuest(server, '틀린코드');
    await issueRecoveryCode(server, { cookie: guest.cookie });
    const refused = await resumeWithCode(server, 'ZZZZ-ZZZZ');
    expect(refused.status).toBe(400);
    expect(errorCodeOf(refused)).toBe('INVALID_CODE');
    expect(cookieFrom(refused, 'ourday_guest')).toBeNull();
  });
});
