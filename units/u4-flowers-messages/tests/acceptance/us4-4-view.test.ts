// US4.4 메시지 보기 (FR5.3, BR3.5). AC4.4.1-AC4.4.3 are screen rules checked in the
// Step 17 screen tests; here the server keeps the text exactly as cleaned up and returns
// it as plain data. Written before the implementation (plan Step 11).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  plantFlower,
  readFlowers,
  registerGuest,
  startTestServer,
  valueOf,
  writeMessage,
  type GuestFlowers,
  type TestServer,
} from '../support/test-server';

describe('US4.4 view messages', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  it('AC4.4.1 Given a message with <script>, Then the server stores and returns it as the same characters', async () => {
    const minji = await registerGuest(server, '민지');
    const text = '<script>alert(1)</script>';
    await plantFlower(server, minji, { spotId: 't17-10', message: text });
    const read = await readFlowers(server, minji);
    expect(read.headers['content-type']).toMatch(/application\/json/);
    expect(valueOf<GuestFlowers>(read).flowers[0]?.message?.text).toBe(text);
  });

  it('AC4.4.2 Given emoji and line breaks, Then they come back unchanged (\\r\\n becomes \\n)', async () => {
    const minji = await registerGuest(server, '민지');
    await plantFlower(server, minji, { spotId: 't17-10' });
    const text = '결혼 축하해요 👨‍👩‍👧‍👦🇰🇷\r\n늘 행복하세요 👍🏽';
    await writeMessage(server, minji, { text });
    const read = valueOf<GuestFlowers>(await readFlowers(server, minji));
    expect(read.flowers[0]?.message?.text).toBe('결혼 축하해요 👨‍👩‍👧‍👦🇰🇷\n늘 행복하세요 👍🏽');
  });

  it('AC4.4.3 Given 60 characters without spaces, Then all of them are kept', async () => {
    const minji = await registerGuest(server, '민지');
    const text = 'ㅋ'.repeat(30) + '하'.repeat(30);
    await plantFlower(server, minji, { spotId: 't17-10', message: text });
    const read = valueOf<GuestFlowers>(await readFlowers(server, minji));
    expect(read.flowers[0]?.message?.text).toBe(text);
  });
});
