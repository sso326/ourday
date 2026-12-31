// C3 publish (implemented by U1, used by U3 and later U4): server messages reach connected guests.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PUBLISHABLE_MESSAGE_TYPES, type GardenPayload } from '@contracts/garden-realtime';
import { registerGuest, startTestServer, type TestServer } from '../support/test-server';
import { connectGarden, isType, type GardenTestClient } from '../support/ws-client';

const STATE: GardenPayload<'gardenStateChanged'> = {
  mode: 'festival',
  photoUploadsOpen: false,
  modeChangedAt: '2027-02-27T05:00:00.000Z',
  undoableUntil: '2027-02-27T05:01:00.000Z',
};

describe('C3 GardenChannelApi.publish', () => {
  let server: TestServer;
  let clients: GardenTestClient[];
  const channel = () => server.composed.u1.channel;

  async function connectedGuest(nickname: string): Promise<GardenTestClient> {
    const guest = await registerGuest(server, nickname);
    const client = connectGarden(server, { cookie: guest.cookie });
    clients.push(client);
    await client.waitFor(isType('sessionReady'));
    return client;
  }

  beforeEach(async () => {
    server = await startTestServer();
    clients = [];
  });
  afterEach(async () => {
    await Promise.all(clients.map((c) => c.close()));
    await server.close();
  });

  it('lists exactly the six publishable types', () => {
    expect([...PUBLISHABLE_MESSAGE_TYPES].sort()).toEqual(
      [
        'flowerPlanted',
        'weddingFinale',
        'gardenStateChanged',
        'messageHidden',
        'messageShown',
        'messageUpdated',
      ].sort(),
    );
  });

  it('delivers a published gardenStateChanged to every connected guest', async () => {
    const first = await connectedGuest('첫째');
    const second = await connectedGuest('둘째');
    const result = channel().publish('gardenStateChanged', STATE);
    expect(result).toEqual({ ok: true, value: { sent: 2 } });
    for (const client of [first, second]) {
      const message = await client.waitFor(isType('gardenStateChanged'));
      expect(message.payload).toEqual(STATE);
      expect(typeof message.seq).toBe('number');
      expect(typeof message.sentAt).toBe('string');
    }
  });

  it('answers sent 0 when nobody is connected', () => {
    expect(channel().publish('gardenStateChanged', STATE)).toEqual({
      ok: true,
      value: { sent: 0 },
    });
  });

  it('strips fields the type does not define', async () => {
    const client = await connectedGuest('셋째');
    const withExtra = { ...STATE, undoSnapshot: { mode: 'normal' } } as typeof STATE;
    expect(channel().publish('gardenStateChanged', withExtra).ok).toBe(true);
    const message = await client.waitFor(isType('gardenStateChanged'));
    expect(message.payload).toEqual(STATE);
  });

  it('refuses a payload that does not match with INVALID_MESSAGE and sends nothing', async () => {
    const client = await connectedGuest('넷째');
    const bad = { ...STATE, mode: 'party' } as unknown as typeof STATE;
    expect(channel().publish('gardenStateChanged', bad)).toMatchObject({
      ok: false,
      error: { code: 'INVALID_MESSAGE', retryable: false },
    });
    expect(await client.collect(isType('gardenStateChanged'), 200)).toEqual([]);
  });

  it('refuses types other Units may not publish (presence, sessionClosed)', async () => {
    const client = await connectedGuest('다섯째');
    for (const type of [
      'presenceMoved',
      'presenceJoined',
      'presenceLeft',
      'sessionClosed',
      'nope',
    ]) {
      const result = channel().publish(type as 'gardenStateChanged', STATE);
      expect(result).toMatchObject({ ok: false, error: { code: 'NOT_PUBLISHABLE' } });
    }
    expect(await client.collect((m) => m.type !== 'presenceJoined', 200)).toEqual([]);
  });
});
