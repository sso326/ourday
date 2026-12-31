// C3 contract: envelope shape, the ten message schemas, OPENED_ELSEWHERE,
// no hidden text in messageHidden, and no message body before authorization.
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildServerMessage,
  clientMoveMessageSchema,
  envelopeSchema,
  GARDEN_MESSAGE_TYPES,
  payloadSchemas,
  positionSchema,
  serverMessageSchema,
  SESSION_CLOSED_REASONS,
} from '@contracts/garden-realtime';
import { registerGuest, startTestServer, type TestServer } from '../support/test-server';
import { connectGarden, isType } from '../support/ws-client';

const SENT_AT = '2027-01-05T03:00:00.000Z';
const AVATAR = {
  presetId: 'preset-1',
  parts: {
    skinTone: 'skin-1',
    hairStyle: 'hair-short',
    hairColor: 'hair-dark-brown',
    outfit: 'outfit-suit',
    outfitColor: 'outfit-forest',
    accessory: 'none',
  },
};

describe('C3 message shapes', () => {
  it('defines exactly the fourteen channel message types', () => {
    expect([...GARDEN_MESSAGE_TYPES].sort()).toEqual(
      [
        'flowerPlanted',
        'weddingFinale',
        'gardenStateChanged',
        'messageHidden',
        'messageShown',
        'messageUpdated',
        'presenceSpeak',
        'presenceBubble',
        'presenceJoined',
        'presenceAvatarChanged',
        'presenceLeft',
        'presenceMove',
        'presenceMoved',
        'sessionClosed',
      ].sort(),
    );
  });

  it('requires type, seq, sentAt and payload on every envelope', () => {
    expect(
      envelopeSchema.safeParse({ type: 'presenceLeft', seq: 3, sentAt: SENT_AT, payload: {} })
        .success,
    ).toBe(true);
    expect(
      envelopeSchema.safeParse({ type: 'presenceLeft', sentAt: SENT_AT, payload: {} }).success,
    ).toBe(false);
    expect(
      envelopeSchema.safeParse({ type: 'presenceLeft', seq: 1.5, sentAt: SENT_AT, payload: {} })
        .success,
    ).toBe(false);
  });

  it('accepts a valid payload for every message type and ignores unknown fields', () => {
    const samples: Record<string, unknown> = {
      presenceMove: { x: 560, y: 528 },
      presenceSpeak: { text: '축하해요!' },
      presenceBubble: { guestId: 'g1', text: '🎉' },
      presenceJoined: { guestId: 'g1', nickname: '민지', avatar: AVATAR, position: { x: 1, y: 2 } },
      presenceAvatarChanged: { guestId: 'g1', avatar: AVATAR },
      presenceMoved: { guestId: 'g1', position: { x: 1151, y: 575 } },
      presenceLeft: { guestId: 'g1' },
      flowerPlanted: {
        flowerId: 'f1',
        spotId: 's1',
        tileX: 3,
        tileY: 4,
        guestId: 'g1',
        nickname: '민지',
        message: null,
      },
      messageUpdated: { messageId: 'm1', flowerId: 'f1', text: '축하해요' },
      messageHidden: { messageId: 'm1', flowerId: 'f1' },
      messageShown: { messageId: 'm1', flowerId: 'f1', text: '축하해요' },
      weddingFinale:{remainingMs:20000},
      gardenStateChanged: {
        mode: 'festival',
        photoUploadsOpen: true,
        modeChangedAt: SENT_AT,
        undoableUntil: null,
      },
      sessionClosed: { reason: 'NOT_AUTHORIZED' },
    };
    for (const type of GARDEN_MESSAGE_TYPES) {
      const parsed = payloadSchemas[type].safeParse({
        ...(samples[type] as object),
        extra: 'ignored',
      });
      expect(parsed.success, type).toBe(true);
      expect(parsed.data).not.toHaveProperty('extra');
    }
  });

  it('includes OPENED_ELSEWHERE in the sessionClosed reasons and rejects unknown reasons', () => {
    expect(SESSION_CLOSED_REASONS).toContain('OPENED_ELSEWHERE');
    expect(payloadSchemas.sessionClosed.safeParse({ reason: 'OPENED_ELSEWHERE' }).success).toBe(
      true,
    );
    expect(payloadSchemas.sessionClosed.safeParse({ reason: 'BYE' }).success).toBe(false);
  });

  it('never carries message text in messageHidden', () => {
    const built = buildServerMessage(
      'messageHidden',
      { messageId: 'm1', flowerId: 'f1', text: '숨긴 메시지 본문' },
      7,
      SENT_AT,
    );
    expect(built.ok).toBe(true);
    if (built.ok) {
      expect(built.value.payload).toEqual({ messageId: 'm1', flowerId: 'f1' });
      expect(JSON.stringify(built.value)).not.toContain('숨긴 메시지 본문');
      expect(serverMessageSchema.safeParse(built.value).success).toBe(true);
    }
  });

  it('keeps positions as integers inside the 1152 x 576 world', () => {
    expect(positionSchema.safeParse({ x: 0, y: 0 }).success).toBe(true);
    expect(positionSchema.safeParse({ x: 1152, y: 0 }).success).toBe(false);
    expect(positionSchema.safeParse({ x: 10, y: 576 }).success).toBe(false);
    expect(positionSchema.safeParse({ x: 10.5, y: 3 }).success).toBe(false);
    expect(
      clientMoveMessageSchema.safeParse({ type: 'presenceMove', payload: { x: -1, y: 3 } }).success,
    ).toBe(false);
  });
});

describe('C3 subscription rule (server)', () => {
  let server: TestServer | undefined;
  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  it('sends no message body to a connection that has not passed authorization', async () => {
    server = await startTestServer();
    const guest = await registerGuest(server, { nickname: '민지' });
    const member = connectGarden(server, { cookie: guest.cookie });
    await member.waitFor(isType('sessionReady'));

    const stranger = connectGarden(server, { cookie: null });
    member.send({ type: 'presenceMove', payload: { x: 560, y: 520 } });
    const closed = await stranger.closed;

    expect(stranger.messages.map((m) => m.type)).toEqual(['sessionClosed']);
    expect(stranger.messages[0]?.payload).toEqual({ reason: 'NOT_AUTHORIZED' });
    expect(JSON.stringify(stranger.messages)).not.toContain('민지');
    expect(closed.code).toBeGreaterThanOrEqual(4000);
    await member.close();
  });
});
