// US2.2 Get a suggested nickname when the name is taken.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerGuest, startTestServer, type TestServer } from '../support/test-server';

interface ErrorBody {
  error: { code: string };
  suggestion?: string;
}

const graphemes = (s: string) =>
  [...new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(s)].length;

describe('US2.2 겹치는 닉네임 대신 제안 받기', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  it('AC2.2.1 Given "민지"가 있을 때 When 또 "민지"를 내면 Then 쓸 수 있는 제안 이름(민지2)이 나온다', async () => {
    await registerGuest(server, { nickname: '민지' });
    const taken = await registerGuest(server, { nickname: '민지' });

    expect(taken.status).toBe(409);
    const body = taken.json as ErrorBody;
    expect(body.error.code).toBe('NICKNAME_TAKEN');
    expect(body.suggestion).toBe('민지2');
  });

  it('AC2.2.2 Given 8자 닉네임이 겹칠 때 When 제안 이름을 만들면 Then 제안도 8자 이내다', async () => {
    await registerGuest(server, { nickname: '가나다라마바사아' });
    const taken = await registerGuest(server, { nickname: '가나다라마바사아' });

    const suggestion = (taken.json as ErrorBody).suggestion ?? '';
    expect(suggestion).toBe('가나다라마바사2');
    expect(graphemes(suggestion)).toBeLessThanOrEqual(8);
  });

  it('AC2.2.3 When 제안 이름을 그대로 누르면 Then 그 이름으로 정해진다', async () => {
    await registerGuest(server, { nickname: '민지' });
    const taken = await registerGuest(server, { nickname: '민지' });
    const suggestion = (taken.json as ErrorBody).suggestion ?? '';

    const accepted = await registerGuest(server, { nickname: suggestion });
    expect(accepted.status).toBe(201);
    expect((accepted.json as { guest: { nickname: string } }).guest.nickname).toBe('민지2');
  });

  it('AC2.2.3 Given 그사이 다른 하객이 제안 이름을 가져갔으면 Then 새 제안이 나온다', async () => {
    await registerGuest(server, { nickname: '민지' });
    const taken = await registerGuest(server, { nickname: '민지' });
    const suggestion = (taken.json as ErrorBody).suggestion ?? '';
    await registerGuest(server, { nickname: suggestion }); // someone else takes 민지2

    const late = await registerGuest(server, { nickname: suggestion });
    expect(late.status).toBe(409);
    // BR2.4 appends n to the nickname that was sent ("민지2"), so the new suggestion is "민지22".
    const fresh = (late.json as ErrorBody).suggestion ?? '';
    expect(fresh).toBe('민지22');
    expect((await registerGuest(server, { nickname: fresh })).status).toBe(201);
  });
});
