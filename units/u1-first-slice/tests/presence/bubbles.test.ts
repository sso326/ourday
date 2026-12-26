import { afterEach, describe, expect, it } from 'vitest';
import { BUBBLE_COOLDOWN_MS, bubbleTextSchema } from '@contracts/garden-realtime';
import { startTestServer, registerGuest, type TestServer } from '../support/test-server';
import { connectGarden, isType } from '../support/ws-client';

describe('ephemeral garden bubbles', () => {
  let server: TestServer | undefined;
  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  it('normalizes whitespace, accepts emoji and refuses empty/oversize messages', () => {
    expect(bubbleTextSchema.parse(' 축하해요!\n 🎉 ')).toBe('축하해요! 🎉');
    expect(bubbleTextSchema.safeParse(' ').success).toBe(false);
    expect(bubbleTextSchema.safeParse('가'.repeat(41)).success).toBe(false);
    expect(bubbleTextSchema.safeParse('🎉'.repeat(40)).success).toBe(true);
  });

  it('broadcasts the authenticated guest id, rate limits, and does not replay messages on join', async () => {
    server = await startTestServer();
    const a = await registerGuest(server, { nickname: '테스트A' });
    const b = await registerGuest(server, { nickname: '테스트B' });
    const first = connectGarden(server, { cookie: a.cookie });
    const second = connectGarden(server, { cookie: b.cookie });
    const ready = await first.waitFor(isType('sessionReady'));
    await second.waitFor(isType('sessionReady'));
    const guestId = (ready.payload?.self as { guestId: string }).guestId;
    first.send({ type: 'presenceSpeak', payload: { guestId: 'fake', text: '🎉 축하해요' } });
    const packet = await second.waitFor(isType('presenceBubble'));
    expect(packet.payload).toEqual({ guestId, text: '🎉 축하해요' });
    expect((await first.waitFor(isType('presenceBubble'))).payload).toEqual(packet.payload);
    first.send({ type: 'presenceSpeak', payload: { text: '연속 전송' } });
    expect(await second.collect(isType('presenceBubble'), 100)).toEqual([]);
    server.clock.advance(BUBBLE_COOLDOWN_MS);
    first.send({ type: 'presenceSpeak', payload: { text: '가'.repeat(41) } });
    expect(await second.collect(isType('presenceBubble'), 100)).toEqual([]);
    first.send({ type: 'presenceSpeak', payload: { text: '좋아요!' } });
    await second.waitFor((m) => m.type === 'presenceBubble' && m.payload?.text === '좋아요!');
    const c = await registerGuest(server, { nickname: '테스트C' });
    const third = connectGarden(server, { cookie: c.cookie });
    await third.waitFor(isType('sessionReady'));
    expect(third.messages.filter(isType('presenceBubble'))).toEqual([]);
    await Promise.all([first.close(), second.close(), third.close()]);
  });
});
