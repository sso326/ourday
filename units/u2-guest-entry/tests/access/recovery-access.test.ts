// Access control for the three recovery actions (BR3.5, BR3.6, NFR2) through the composed server.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { OTHER_ORIGIN } from '../support/fixtures';
import {
  cookieFrom,
  currentRecoveryCode,
  errorCodeOf,
  issueRecoveryCode,
  registerGuest,
  resumeWithCode,
  sendHttp,
  setCookies,
  startTestServer,
  type TestServer,
} from '../support/test-server';

describe('recovery access control', () => {
  let server: TestServer;

  beforeAll(async () => {
    server = await startTestServer();
  });
  afterAll(async () => {
    await server.close();
  });

  it('getting a code and reading the code number need a guest cookie', async () => {
    const issue = await issueRecoveryCode(server);
    expect(issue.status).toBe(401);
    expect(errorCodeOf(issue)).toBe('NO_CREDENTIAL');
    const current = await currentRecoveryCode(server);
    expect(current.status).toBe(401);
    expect(errorCodeOf(current)).toBe('NO_CREDENTIAL');
    const forged = await currentRecoveryCode(server, { cookie: 'ourday_guest=not-a-real-secret' });
    expect(errorCodeOf(forged)).toBe('NO_CREDENTIAL');
  });

  it('all three actions refuse another site', async () => {
    const guest = await registerGuest(server, '다른사이트');
    const issue = await issueRecoveryCode(server, { cookie: guest.cookie, origin: OTHER_ORIGIN });
    const current = await currentRecoveryCode(server, { cookie: guest.cookie, origin: OTHER_ORIGIN });
    const resume = await resumeWithCode(server, 'ABCD2345', { origin: OTHER_ORIGIN });
    for (const result of [issue, current, resume]) {
      expect(result.status).toBe(403);
      expect(errorCodeOf(result)).toBe('FORBIDDEN_ORIGIN');
    }
    // A POST with no Origin at all is refused too; no lock row is made for it.
    expect(errorCodeOf(await resumeWithCode(server, 'ABCD2345', { origin: null }))).toBe(
      'FORBIDDEN_ORIGIN',
    );
    const crossSite = await sendHttp(`${server.baseUrl}/api/recovery-code`, {
      headers: { cookie: guest.cookie, 'sec-fetch-site': 'cross-site' },
    });
    expect(errorCodeOf(crossSite)).toBe('FORBIDDEN_ORIGIN');
  });

  it('a same-origin GET without an Origin header works (browsers send none)', async () => {
    const guest = await registerGuest(server, '같은사이트');
    const issued = (await issueRecoveryCode(server, { cookie: guest.cookie })).json as {
      credentialId: string;
    };
    const current = await currentRecoveryCode(server, { cookie: guest.cookie, origin: null });
    expect(current.status).toBe(200);
    expect(current.json).toEqual({ credentialId: issued.credentialId });
  });

  it('a guest id in the request body is ignored: the code goes to the cookie guest', async () => {
    const owner = await registerGuest(server, '본인하객');
    const other = await registerGuest(server, '남의하객');
    const issued = await issueRecoveryCode(server, {
      cookie: owner.cookie,
      body: { guestId: other.guestId },
    });
    const code = (issued.json as { code: string }).code;
    const resumed = await resumeWithCode(server, code);
    expect(resumed.json).toMatchObject({ guest: { guestId: owner.guestId } });
    const otherCurrent = await currentRecoveryCode(server, { cookie: other.cookie });
    expect(otherCurrent.json).toEqual({ credentialId: null });
  });

  it('answers and logs never carry another raw code, and the code number never reveals the code', async () => {
    const guest = await registerGuest(server, '기록확인');
    const issued = await issueRecoveryCode(server, { cookie: guest.cookie });
    const code = (issued.json as { code: string }).code;
    const current = await currentRecoveryCode(server, { cookie: guest.cookie });
    expect(current.text).not.toContain(code);
    const resumed = await resumeWithCode(server, code);
    expect(resumed.text).not.toContain(code);
    await resumeWithCode(server, 'TYPO-2345');
    const logs = server.logger.text();
    expect(logs).not.toContain(code);
    expect(logs).not.toContain('TYPO');
    const guestSecret = guest.cookie.split('=')[1] ?? '';
    expect(logs).not.toContain(guestSecret);
    const lock = cookieFrom(resumed, 'ourday_lock')?.split('=')[1];
    if (lock) expect(logs).not.toContain(lock);
  });

  it('a removed guest\'s code is the same INVALID_CODE as a wrong one', async () => {
    const guest = await registerGuest(server, '삭제될하객');
    const code = ((await issueRecoveryCode(server, { cookie: guest.cookie })).json as { code: string })
      .code;
    await server.composed.u1.identity.revokeCredentials(guest.guestId);
    const resumed = await resumeWithCode(server, code);
    expect(resumed.status).toBe(400);
    expect(errorCodeOf(resumed)).toBe('INVALID_CODE');
    expect(cookieFrom(resumed, 'ourday_guest')).toBeNull();
  });

  it('the lock cookie is HttpOnly, Secure, SameSite=Lax, Path=/, without Domain, until the retention end', async () => {
    const first = await resumeWithCode(server, 'ZZZZ-ZZZZ');
    const lockLine = setCookies(first).find((c) => c.startsWith('ourday_lock='));
    expect(lockLine).toBeDefined();
    expect(lockLine).toMatch(/^ourday_lock=[A-Za-z0-9_-]{43};/);
    expect(lockLine).toContain('HttpOnly');
    expect(lockLine).toContain('Secure');
    expect(lockLine).toContain('SameSite=Lax');
    expect(lockLine).toContain('Path=/');
    expect(lockLine).not.toMatch(/Domain=/i);
    expect(lockLine).toContain('Expires=Sun, 27 Feb 2028 15:00:00 GMT');
    // The page and the other actions never set it (BR5.1).
    const page = await sendHttp(`${server.baseUrl}/garden`);
    expect(setCookies(page).some((c) => c.startsWith('ourday_lock='))).toBe(false);
    // A known lock cookie is reused, not replaced.
    const again = await resumeWithCode(server, 'ZZZZ-ZZZZ', { cookie: cookieFrom(first, 'ourday_lock') });
    expect(setCookies(again).some((c) => c.startsWith('ourday_lock='))).toBe(false);
  });
});
