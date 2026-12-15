// C3 messages U4 publishes: flowerPlanted, messageUpdated, messageHidden, messageShown
// arrive in their C3 shapes; messageHidden never carries text (BR2.7, BR3.6, BR4.2, BR4.3).
// Written before the U4 implementation (plan Step 10, Testing Contract custom ordering).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { serverMessageSchema } from '@contracts/garden-realtime';
import {
  adminCookie,
  call,
  plantFlower,
  registerGuest,
  startTestServer,
  valueOf,
  writeMessage,
  type FlowerView,
  type TestGuest,
  type TestServer,
} from '../support/test-server';
import { connectReady, isType, type GardenTestClient } from '../support/ws-client';

describe('C3 messages published by U4', () => {
  let server: TestServer;
  let watcher: GardenTestClient;
  let minji: TestGuest;

  beforeEach(async () => {
    server = await startTestServer();
    minji = await registerGuest(server, '민지');
    const sua = await registerGuest(server, '수아');
    watcher = await connectReady(server, sua.cookie);
  });
  afterEach(async () => {
    await watcher.close();
    await server.close();
  });

  it('flowerPlanted carries the flower, the planter and the message, in the C3 shape', async () => {
    const flower = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, minji, { spotId: 't17-10', message: '축하해요' }),
    ).flower;
    const received = await watcher.waitFor(isType('flowerPlanted'));
    expect(serverMessageSchema.safeParse(received).success).toBe(true);
    expect(received.payload).toEqual({
      flowerId: flower.flowerId,
      spotId: 't17-10',
      tileX: 17,
      tileY: 10,
      guestId: minji.guestId,
      nickname: '민지',
      message: { messageId: flower.message?.messageId, text: '축하해요' },
    });
  });

  it('flowerPlanted without a message carries message null', async () => {
    await plantFlower(server, minji, { spotId: 't17-10' });
    const received = await watcher.waitFor(isType('flowerPlanted'));
    expect(received.payload?.message).toBeNull();
  });

  it('messageUpdated carries messageId, flowerId and the new text', async () => {
    const flower = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, minji, { spotId: 't17-10' }),
    ).flower;
    const written = valueOf<{ messageId: string; text: string }>(
      await writeMessage(server, minji, { text: '나중에 붙인 글' }),
    );
    const received = await watcher.waitFor(isType('messageUpdated'));
    expect(serverMessageSchema.safeParse(received).success).toBe(true);
    expect(received.payload).toEqual({
      messageId: written.messageId,
      flowerId: flower.flowerId,
      text: '나중에 붙인 글',
    });
  });

  it('messageHidden carries only messageId and flowerId, never the text; messageShown brings it back', async () => {
    const flower = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, minji, { spotId: 't17-10', message: '비밀 아닌 글' }),
    ).flower;
    const messageId = flower.message?.messageId ?? '';
    const { cookie } = await adminCookie(server);

    await call(server, 'POST', `/admin/api/messages/${messageId}/hide`, { cookie });
    const hidden = await watcher.waitFor(isType('messageHidden'));
    expect(serverMessageSchema.safeParse(hidden).success).toBe(true);
    expect(hidden.payload).toEqual({ messageId, flowerId: flower.flowerId });
    expect(JSON.stringify(hidden)).not.toContain('비밀 아닌 글');

    await call(server, 'POST', `/admin/api/messages/${messageId}/show`, { cookie });
    const shown = await watcher.waitFor(isType('messageShown'));
    expect(shown.payload).toEqual({ messageId, flowerId: flower.flowerId, text: '비밀 아닌 글' });
  });
});
