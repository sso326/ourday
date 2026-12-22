// code generation plan Step 17: apps/web composition with and without U7.
import { afterEach, describe, expect, it } from 'vitest';
import { CLOSES_AT } from '../support/manual-clock';
import {
  adminCookie,
  retentionStatus,
  sendHttp,
  startTestServer,
  type TestServer,
} from '../support/test-server';

let server: TestServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

describe('apps/web composition', () => {
  it('without retention, U7 is not composed and U1 to U6 answer as before, also after the day', async () => {
    server = await startTestServer({ clockStart: CLOSES_AT, retention: false });
    expect(server.composed.u7).toBeNull();
    const page = await sendHttp(`${server.baseUrl}/garden`);
    expect(page.status).toBe(200);
    expect(page.text).toContain('ourday-boot');
    const { cookie } = await adminCookie(server);
    expect((await retentionStatus(server, cookie)).status).toBe(404);
  });

  it('with retention, U7 is composed: its routes answer and the guard runs before U1', async () => {
    server = await startTestServer({ clockStart: CLOSES_AT });
    expect(server.composed.u7).not.toBeNull();
    expect(server.retentionWaits).toEqual([]);
    expect(server.logger.find('retention.window')).toHaveLength(1);
    const { cookie } = await adminCookie(server);
    expect((await retentionStatus(server, cookie)).status).toBe(200);
    const page = await sendHttp(`${server.baseUrl}/garden`);
    expect(page.text).not.toContain('ourday-boot');
    expect(page.text).toContain('함께해 주셔서 고맙습니다');
  });

  it('U6 and U7 are both there, and U7 left U6 untouched', async () => {
    server = await startTestServer({ clockStart: '2027-02-27T03:00:00.000Z' });
    expect(server.composed.u6).not.toBeNull();
    const { cookie } = await adminCookie(server);
    const festival = await sendHttp(`${server.baseUrl}/admin/api/festival/status`, {
      headers: { cookie },
    });
    expect(festival.status).toBe(200);
  });
});
