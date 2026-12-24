// Guest HTTP access control (team.md Testing Posture: access test, BR4.1, BR4.4, BR4.5, BR4.8).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createOriginCheck, clientIpOf, parseAllowedOrigins } from '../../server/http/origin';
import { renderPage, renderUnavailablePage } from '../../server/http/guest-routes';
import { buildAvatarAvailability } from '../../domain/avatar-catalog';
import { loadRealCatalog } from '../support/test-catalog';
import {
  readBoot,
  registerGuest,
  sendHttp,
  startTestServer,
  type TestServer,
} from '../support/test-server';

describe('registration and page over HTTP', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  it('BR4.1 puts the secret only in the cookie, never in the body or other headers', async () => {
    const result = await registerGuest(server, { nickname: '민지' });
    expect(result.status).toBe(201);
    const secret = result.cookie?.split('=')[1] ?? '';
    expect(secret.length).toBeGreaterThanOrEqual(43);
    expect(result.text).not.toContain(secret);
    expect(Object.keys(result.json as object).sort()).toEqual(['adjustedSlots', 'guest']);
    const otherHeaders = Object.entries(result.headers).filter(([name]) => name !== 'set-cookie');
    expect(JSON.stringify(otherHeaders)).not.toContain(secret);
    expect(String(result.headers['cache-control'])).toBe('no-store');
  });

  it('BR4.8 sets the cookie HttpOnly, Secure, SameSite=Lax, Path=/, no Domain, expiring at the retention end', async () => {
    const { setCookie } = await registerGuest(server, { nickname: '민지' });
    const attributes = (setCookie ?? '').split(';').map((s) => s.trim().toLowerCase());
    expect(attributes).toContain('httponly');
    expect(attributes).toContain('secure');
    expect(attributes).toContain('samesite=lax');
    expect(attributes).toContain('path=/');
    expect(attributes.some((a) => a.startsWith('domain'))).toBe(false);
    expect(attributes).toContain('expires=sun, 27 feb 2028 15:00:00 gmt');
  });

  it('BR4.8 refuses registration from another origin or without an origin', async () => {
    const foreign = await registerGuest(server, {
      nickname: '민지',
      origin: 'https://evil.example',
    });
    const none = await registerGuest(server, { nickname: '하늘', origin: null });
    for (const result of [foreign, none]) {
      expect(result.status).toBe(403);
      expect(result.json).toMatchObject({ error: { code: 'FORBIDDEN_ORIGIN' } });
      expect(result.setCookie).toBeNull();
    }
  });

  it('answers a malformed body in the shared error shape', async () => {
    const result = await sendHttp(`${server.baseUrl}/api/guests`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://garden.test' },
      body: '{"nickname": ',
    });
    expect(result.status).toBe(400);
    expect(result.json).toMatchObject({ error: { code: 'INVALID_REQUEST', retryable: false } });
  });

  it('BR4.5 clears a bad cookie on /garden and shows the entry', async () => {
    const page = await sendHttp(`${server.baseUrl}/garden`, {
      headers: { cookie: 'ourday_guest=forged' },
    });
    expect(page.status).toBe(200);
    expect(String(page.headers['set-cookie'])).toMatch(/^ourday_guest=;.*Max-Age=0/);
    expect((readBoot(page.text) as { guest: unknown }).guest).toBeNull();
  });

  it('BR4.4 does not let X-Forwarded-For dodge the per-address limit', async () => {
    for (let i = 0; i < 30; i += 1) {
      const r = await registerGuest(server, {
        nickname: `손님${i}`,
        headers: { 'fly-client-ip': '203.0.113.9', 'x-forwarded-for': `198.51.100.${i}` },
      });
      expect(r.status).toBe(201);
    }
    const blocked = await registerGuest(server, {
      nickname: '손님99',
      headers: { 'fly-client-ip': '203.0.113.9', 'x-forwarded-for': '192.0.2.200' },
    });
    expect(blocked.status).toBe(429);
    expect(blocked.json).toMatchObject({ error: { code: 'RATE_LIMITED', retryable: true } });
  });

  it('keeps the page free of other guests and shows only approved assets', async () => {
    await registerGuest(server, { nickname: '민지' });
    const page = await sendHttp(`${server.baseUrl}/garden`);
    expect(page.text).not.toContain('민지');
    const boot = readBoot(page.text) as { assets: Array<{ id: string }> };
    expect(boot.assets.map((a) => a.id)).toContain('GAR-007');
  });
});

describe('origin and address helpers', () => {
  it('matches origins exactly', () => {
    const check = createOriginCheck(['https://ourday.example']);
    expect(check('https://ourday.example')).toBe(true);
    expect(check('https://preview.ourday.example')).toBe(false);
    expect(check('http://ourday.example')).toBe(false);
    expect(check('null')).toBe(false);
    expect(check(undefined)).toBe(false);
  });

  it('parses ALLOWED_ORIGINS and refuses paths', () => {
    expect(parseAllowedOrigins('https://a.example, https://b.example/')).toEqual([
      'https://a.example',
      'https://b.example',
    ]);
    expect(() => parseAllowedOrigins('https://a.example/garden')).toThrow();
  });

  it('reads the client address from Fly-Client-IP only', () => {
    expect(clientIpOf({ 'fly-client-ip': '203.0.113.9' })).toBe('203.0.113.9');
    expect(clientIpOf({ 'x-forwarded-for': '203.0.113.9' })).toBe('unknown');
    expect(clientIpOf({ 'fly-client-ip': 'not-an-ip' })).toBe('unknown');
  });

  it('BR2.6 keeps markup in a nickname inert inside the boot script', () => {
    const html = renderPage('<body><!--ourday-boot--></body>', {
      guest: {
        guestId: 'g',
        nickname: '</script><b>$&',
        avatar: { presetId: 'preset-1', parts: {} as never },
        createdAt: '2027-01-05T03:00:00.000Z',
      },
      gardenState: null,
      avatars: buildAvatarAvailability(loadRealCatalog()),
      assets: [],
    });
    expect(html).not.toContain('</script><b>');
    expect((readBoot(html) as { guest: { nickname: string } }).guest.nickname).toBe(
      '</script><b>$&',
    );
  });
});

describe('G8 server fallback markup', () => {
  it('escapes configured venue and omits an unsafe invitation link', () => {
    const page = renderUnavailablePage({
      weddingDate: '2027-02-27',
      venueName: '<script>alert(1)</script> & 예식장',
      invitationUrl: 'javascript:alert(1)',
    });
    expect(page).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; 예식장');
    expect(page).not.toContain('<script>');
    expect(page).not.toContain('javascript:');
    expect(page).not.toContain('청첩장 열기');
  });
  it('omits optional venue and invitation when unset', () => {
    const page = renderUnavailablePage({
      weddingDate: '2027-02-27',
      venueName: '',
      invitationUrl: '',
    });
    expect(page).toContain('2027년 2월 27일 토요일');
    expect(page).toContain('href="/garden"');
    expect(page).not.toContain('청첩장 열기');
  });
});
