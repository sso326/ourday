// US1.1 Arrive at the garden entrance from the link.
import { afterEach, describe, expect, it } from 'vitest';
import {
  readBoot,
  registerGuest,
  sendHttp,
  startTestServer,
  type TestServer,
} from '../support/test-server';

interface Boot {
  guest: { nickname: string } | null;
  avatars: { locked: boolean };
}

const HANGUL = /[가-힣]/;

describe('US1.1 링크로 정원 입구에 도착하기', () => {
  let server: TestServer | undefined;
  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  it('AC1.1.1 Given 지원 브라우저, When 정원 링크를 누르면, Then 로그인·가입·설치 화면 없이 아치 앞 화면이 나온다', async () => {
    server = await startTestServer();
    const page = await sendHttp(`${server.baseUrl}/garden`, {
      headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) KAKAOTALK' },
    });

    expect(page.status).toBe(200);
    expect(String(page.headers['content-type'])).toContain('text/html');
    const boot = readBoot(page.text) as Boot;
    expect(boot.guest).toBeNull();
    for (const word of ['로그인', '회원가입', '설치', 'login', 'sign up']) {
      expect(page.text).not.toContain(word);
    }
  });

  it('AC1.1.2 Given 같은 공유 링크, When 서로 다른 두 기기에서 열면, Then 두 기기 모두 아치 앞 화면에 도착한다', async () => {
    server = await startTestServer();
    const iphone = await sendHttp(`${server.baseUrl}/garden`, {
      headers: { 'user-agent': 'Mozilla/5.0 (iPhone) Safari' },
    });
    const android = await sendHttp(`${server.baseUrl}/garden`, {
      headers: { 'user-agent': 'Mozilla/5.0 (Linux; Android 15) Chrome' },
    });

    for (const page of [iphone, android]) {
      expect(page.status).toBe(200);
      expect((readBoot(page.text) as Boot).guest).toBeNull();
    }
  });

  it('AC1.1.2 Given 쓸 수 없는 접근 정보 쿠키, When 정원 링크를 열면, Then 쿠키를 지우고 아치 앞 화면을 보인다', async () => {
    server = await startTestServer();
    const page = await sendHttp(`${server.baseUrl}/garden`, {
      headers: { cookie: 'ourday_guest=stale-or-forged-secret' },
    });

    expect(page.status).toBe(200);
    expect((readBoot(page.text) as Boot).guest).toBeNull();
    const setCookie = String(page.headers['set-cookie']);
    expect(setCookie).toContain('ourday_guest=;');
    expect(setCookie).toMatch(/Max-Age=0/i);
  });

  it('AC1.1.2 Given 이미 입장한 브라우저, When 같은 링크를 다시 열면, Then 그 하객으로 바로 정원에 들어간다', async () => {
    server = await startTestServer();
    const registered = await registerGuest(server, { nickname: '민지' });
    const page = await sendHttp(`${server.baseUrl}/garden`, {
      headers: { cookie: registered.cookie ?? '' },
    });

    expect((readBoot(page.text) as Boot).guest?.nickname).toBe('민지');
  });

  it('AC1.1.3 Given 아치 앞 화면, When 서버가 내는 문구를 보면, Then 문구가 한국어다', async () => {
    server = await startTestServer({ catalog: 'locked' });
    const page = await sendHttp(`${server.baseUrl}/garden`);

    expect(page.text).toMatch(/<html[^>]*lang="ko"/);
    const title = page.text.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
    expect(title).toMatch(HANGUL);
    const noscript = page.text.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1] ?? '';
    expect(noscript).toMatch(HANGUL);
    // Locked entry (BR3.3) is part of the same page.
    expect((readBoot(page.text) as Boot).avatars.locked).toBe(true);
  });
});
