// US2.1 Choose a nickname (server boundary).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerGuest, startTestServer, type TestServer } from '../support/test-server';

function errorCode(json: unknown): string | undefined {
  return (json as { error?: { code?: string } } | null)?.error?.code;
}

function nicknameOf(json: unknown): string | undefined {
  return (json as { guest?: { nickname?: string } } | null)?.guest?.nickname;
}

describe('US2.1 닉네임 정하기', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  it('AC2.1.1 When 2자 또는 8자를 내면 Then 받아들인다', async () => {
    const two = await registerGuest(server, { nickname: '민지' });
    const eight = await registerGuest(server, { nickname: '가나다라마바사아' });

    expect(two.status).toBe(201);
    expect(nicknameOf(two.json)).toBe('민지');
    expect(eight.status).toBe(201);
    expect(nicknameOf(eight.json)).toBe('가나다라마바사아');
  });

  it('AC2.1.1 When 1자 또는 9자를 내면 Then 글자 수 이유와 함께 거절한다', async () => {
    const one = await registerGuest(server, { nickname: '민' });
    const nine = await registerGuest(server, { nickname: '가나다라마바사아자' });

    expect(one.status).toBe(400);
    expect(errorCode(one.json)).toBe('TOO_SHORT');
    expect(nine.status).toBe(400);
    expect(errorCode(nine.json)).toBe('TOO_LONG');
  });

  it('AC2.1.2 When 공백만 내면 Then 거절하고, 앞뒤 공백은 지운 뒤 센다', async () => {
    const blank = await registerGuest(server, { nickname: '   \u{3000} ' });
    const padded = await registerGuest(server, { nickname: '  하늘  ' });

    expect(errorCode(blank.json)).toBe('BLANK');
    expect(padded.status).toBe(201);
    expect(nicknameOf(padded.json)).toBe('하늘');
  });

  it('AC2.1.3 Given 이모지가 든 닉네임 When 글자 수를 세면 Then 이모지 1개를 1자로 센다', async () => {
    const tulipOnly = await registerGuest(server, { nickname: '🌷' });
    const tulipName = await registerGuest(server, { nickname: '🌷꽃' });
    const family = await registerGuest(server, { nickname: '👨‍👩‍👧‍👦가족' });

    expect(errorCode(tulipOnly.json)).toBe('TOO_SHORT');
    expect(tulipName.status).toBe(201);
    expect(family.status).toBe(201);
    expect(nicknameOf(family.json)).toBe('👨‍👩‍👧‍👦가족');
  });

  it('AC2.1.4 Given "Minji"가 있을 때 When "minji"를 내면 Then 같은 닉네임으로 보고 거절한다', async () => {
    const first = await registerGuest(server, { nickname: 'Minji' });
    const second = await registerGuest(server, { nickname: 'minji' });

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
    expect(errorCode(second.json)).toBe('NICKNAME_TAKEN');
  });

  it('AC2.1.5 Given 두 하객이 같은 닉네임을 동시에 낼 때 Then 한 명만 성공한다', async () => {
    const results = await Promise.all([
      registerGuest(server, { nickname: '동시' }),
      registerGuest(server, { nickname: '동시' }),
    ]);

    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409]);
  });
});
