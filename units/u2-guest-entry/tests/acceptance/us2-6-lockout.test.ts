// US2.6 복구 코드 잠금 (AC2.6.1~AC2.6.3), through the composed server.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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

const TEN_MINUTES = 10 * 60 * 1000;

describe('US2.6 recovery code lockout', () => {
  let server: TestServer;
  let code: string;

  beforeEach(async () => {
    server = await startTestServer();
    const guest = await registerGuest(server, '잠금하객');
    code = ((await issueRecoveryCode(server, { cookie: guest.cookie })).json as { code: string })
      .code;
  });
  afterEach(async () => {
    await server.close();
  });

  /** Sends four wrong codes from one device and returns its lock cookie. */
  async function fourWrong(): Promise<string> {
    const first = await resumeWithCode(server, 'WRNG-WRNG');
    const lock = cookieFrom(first, 'ourday_lock');
    if (!lock) throw new Error('no lock cookie');
    for (let i = 0; i < 3; i += 1) {
      const next = await resumeWithCode(server, 'WRNG-WRNG', { cookie: lock });
      expect(errorCodeOf(next)).toBe('INVALID_CODE');
    }
    return lock;
  }

  it('AC2.6.1 Given one device, When a wrong code is entered 5 times in a row, Then code entry is locked for 10 minutes with the time left', async () => {
    const lock = await fourWrong();
    const fifth = await resumeWithCode(server, 'WRNG-WRNG', { cookie: lock });
    expect(fifth.status).toBe(429);
    expect(fifth.json).toMatchObject({
      error: { code: 'LOCKED', retryable: true },
      retryAfterSeconds: 600,
    });
    // Even the right code is not checked while locked.
    server.clock.advance(60_000);
    const right = await resumeWithCode(server, code, { cookie: lock });
    expect(errorCodeOf(right)).toBe('LOCKED');
    expect((right.json as { retryAfterSeconds: number }).retryAfterSeconds).toBe(540);
    expect(cookieFrom(right, 'ourday_guest')).toBeNull();
  });

  it('AC2.6.2 Given a locked device, When the guest joins with a new name or opens the garden page, Then both work', async () => {
    const lock = await fourWrong();
    await resumeWithCode(server, 'WRNG-WRNG', { cookie: lock });

    const page = await sendHttp(`${server.baseUrl}/garden`, { headers: { cookie: lock } });
    expect(page.status).toBe(200);
    expect(readBoot(page.text).gardenState?.weddingInfo.venueName).toBe('테스트 예식장');
    const newGuest = await registerGuest(server, '새이름');
    expect(newGuest.guestId.length).toBeGreaterThan(0);
  });

  it('AC2.6.3 Given 10 minutes have passed, When the right code is entered, Then the guest gets in', async () => {
    const lock = await fourWrong();
    await resumeWithCode(server, 'WRNG-WRNG', { cookie: lock });
    server.clock.advance(TEN_MINUTES);
    const resumed = await resumeWithCode(server, code, { cookie: lock });
    expect(resumed.status).toBe(200);
    expect(cookieFrom(resumed, 'ourday_guest')).not.toBeNull();
  });

  it('a right code before the fifth failure clears the count (BR5.3)', async () => {
    const lock = await fourWrong();
    expect((await resumeWithCode(server, code, { cookie: lock })).status).toBe(200);
    for (let i = 0; i < 4; i += 1) {
      expect(errorCodeOf(await resumeWithCode(server, 'WRNG-WRNG', { cookie: lock }))).toBe(
        'INVALID_CODE',
      );
    }
  });
});
