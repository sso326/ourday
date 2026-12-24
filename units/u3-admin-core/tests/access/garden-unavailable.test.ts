// FR1.4 / AC1.4.2~3: even without a working garden state or identity read,
// the composed HTTP server renders the startup wedding info and a retry link.
import { internalError } from '@contracts/common';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { registerGuest, sendHttp, startTestServer, type TestServer } from '../support/test-server';

describe('G8 server fallback in the composed app', () => {
  let server: TestServer;
  beforeAll(async () => {
    server = await startTestServer({
      env: {
        WEDDING_VENUE_NAME: '테스트 & 예식장',
        INVITATION_URL: 'https://invitation.test/ourday?a=1&b=2',
        DELETION_CONTACT: 'private-test-contact',
      },
    });
  });
  afterAll(async () => {
    await server.close();
  });

  function expectG8(page: Awaited<ReturnType<typeof sendHttp>>) {
    expect(page.status).toBe(503);
    expect(page.headers['content-type']).toContain('text/html');
    expect(page.headers['cache-control']).toBe('no-store');
    expect(page.headers['x-content-type-options']).toBe('nosniff');
    expect(page.text).toContain('정원을 불러오지 못했어요');
    expect(page.text).toContain('href="/garden">다시 시도');
    expect(page.text).toContain('2027년 2월 27일 토요일');
    expect(page.text).toContain('테스트 &amp; 예식장');
    expect(page.text).toContain('href="https://invitation.test/ourday?a=1&amp;b=2"');
    expect(page.text).not.toContain('ourday-boot');
    expect(page.text).not.toContain('private-test-contact');
  }

  it('keeps the valid guest cookie when an identity DB read fails, then allows retry', async () => {
    const guest = await registerGuest(server, '민지');
    expect(guest.cookie).toBeTruthy();
    const headers = { cookie: guest.cookie ?? '' };
    const dbRead = vi.spyOn(server.db, 'query').mockRejectedValue(new Error('database down'));
    try {
      const page = await sendHttp(`${server.baseUrl}/garden`, { headers });
      expectG8(page);
      expect(page.headers['set-cookie']).toBeUndefined();
      expect(page.text).not.toContain(headers.cookie);
    } finally {
      dbRead.mockRestore();
    }
    const recovered = await sendHttp(`${server.baseUrl}/garden`, { headers });
    expect(recovered.status).toBe(200);
    expect(recovered.text).toContain('민지');
  });

  it('shows wedding info to a new visitor even when the garden state reader fails', async () => {
    const read = vi
      .spyOn(server.composed.u3.gardenState, 'getGardenState')
      .mockResolvedValue(internalError('test garden state failure'));
    try {
      const page = await sendHttp(`${server.baseUrl}/garden`);
      expectG8(page);
      expect(page.headers['set-cookie']).toBeUndefined();
    } finally {
      read.mockRestore();
    }
    const recovered = await sendHttp(`${server.baseUrl}/garden`);
    expect(recovered.status).toBe(200);
    expect(recovered.text).toContain('ourday-boot');
  });
});
