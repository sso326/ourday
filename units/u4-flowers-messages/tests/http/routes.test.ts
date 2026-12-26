// U4 routes: answer shapes, bad input, unknown messageId, body size, alreadyPlanted.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { visibleFlowerSchema } from '@contracts/garden-records-read';
import {
  adminCookie,
  call,
  errorCodeOf,
  plantFlower,
  readFlowers,
  registerGuest,
  startTestServer,
  valueOf,
  writeMessage,
  type GuestFlowers,
  type TestGuest,
  type TestServer,
} from '../support/test-server';

describe('U4 routes', () => {
  let server: TestServer;
  let minji: TestGuest;
  beforeEach(async () => {
    server = await startTestServer();
    minji = await registerGuest(server, '민지');
  });
  afterEach(async () => {
    await server.close();
  });

  it('answers the guest read in the Result shape, never cached', async () => {
    const answer = await readFlowers(server, minji);
    expect(answer.status).toBe(200);
    expect(answer.headers['cache-control']).toBe('no-store');
    expect(answer.headers['x-content-type-options']).toBe('nosniff');
    expect(answer.json).toEqual({
      ok: true,
      value: { flowers: [], myFlowerId: null, writable: true },
    });
  });

  it('answers a plant with the flower in the C8 shape, then alreadyPlanted on a second plant', async () => {
    const first = await plantFlower(server, minji, { spotId: 't17-10' });
    const value = valueOf<{ flower: unknown; alreadyPlanted: boolean }>(first);
    expect(visibleFlowerSchema.strict().safeParse(value.flower).success).toBe(true);
    expect(value.alreadyPlanted).toBe(false);
    const second = await plantFlower(server, minji, { spotId: 't16-10' });
    expect(second.status).toBe(200);
    expect(valueOf<{ alreadyPlanted: boolean }>(second).alreadyPlanted).toBe(true);
    const read = valueOf<GuestFlowers>(await readFlowers(server, minji));
    expect(read.myFlowerId).toBe((value.flower as { flowerId: string }).flowerId);
  });

  it('persists a selected style and returns it in the shared flower read', async () => {
    const invalid = await plantFlower(server, minji, { spotId: 't17-10', flowerStyle: 'invalid' });
    expect(errorCodeOf(invalid)).toBe('INVALID_INPUT');
    const answer = valueOf<{ flower: { flowerStyle: string } }>(
      await plantFlower(server, minji, {
        spotId: 't17-10',
        flowerStyle: 'rose-pink',
      }),
    );
    expect(answer.flower.flowerStyle).toBe('rose-pink');
    const record = await server.db.query<{ flower_style: string }>(
      'SELECT flower_style FROM flower',
    );
    expect(record.rows[0]?.flower_style).toBe('rose-pink');
    expect(valueOf<GuestFlowers>(await readFlowers(server, minji)).flowers[0]).toMatchObject({
      flowerStyle: 'rose-pink',
    });
    const second = valueOf<{ flower: { flowerStyle: string } }>(
      await plantFlower(server, minji, {
        spotId: 't16-10',
        flowerStyle: 'lavender',
      }),
    );
    expect(second.flower.flowerStyle).toBe('rose-pink');
  });

  it('treats an empty or null message as no message when planting', async () => {
    const answer = valueOf<{ flower: { message: unknown } }>(
      await plantFlower(server, minji, { spotId: 't17-10', message: '' }),
    );
    expect(answer.flower.message).toBeNull();
    const junho = await registerGuest(server, '준호');
    const other = valueOf<{ flower: { message: unknown } }>(
      await plantFlower(server, junho, { spotId: 't16-10', message: null }),
    );
    expect(other.flower.message).toBeNull();
  });

  it('refuses bad input with INVALID_INPUT', async () => {
    for (const body of [{}, { spotId: 3 }, { spotId: '' }, { spotId: 't17-10', message: 5 }]) {
      const answer = await plantFlower(server, minji, body);
      expect(answer.status).toBe(400);
      expect(errorCodeOf(answer)).toBe('INVALID_INPUT');
    }
    expect(errorCodeOf(await writeMessage(server, minji, {}))).toBe('INVALID_INPUT');
    const notJson = await call(server, 'POST', '/api/flowers', {
      cookie: minji.cookie,
      rawBody: '{not json',
    });
    expect(errorCodeOf(notJson)).toBe('INVALID_INPUT');
  });

  it('refuses a body over the size limit', async () => {
    const answer = await plantFlower(server, minji, {
      spotId: 't17-10',
      message: '가'.repeat(5_000),
    });
    expect(answer.status).toBe(413);
    expect(errorCodeOf(answer)).toBe('INVALID_INPUT');
  });

  it('answers MESSAGE_NOT_FOUND for an unknown messageId, and the admin list shape', async () => {
    const { cookie } = await adminCookie(server);
    for (const action of ['hide', 'show']) {
      const answer = await call(server, 'POST', `/admin/api/messages/nope/${action}`, { cookie });
      expect(answer.status).toBe(404);
      expect(errorCodeOf(answer)).toBe('MESSAGE_NOT_FOUND');
    }
    await plantFlower(server, minji, { spotId: 't17-10', message: '축하해요' });
    const list = valueOf<{ messages: unknown[] }>(
      await call(server, 'GET', '/admin/api/messages', { cookie }),
    );
    expect(list.messages).toEqual([
      {
        messageId: expect.any(String),
        flowerId: expect.any(String),
        nickname: '민지',
        text: '축하해요',
        hidden: false,
        hiddenAt: null,
        updatedAt: '2027-01-05T03:00:00.000Z',
      },
    ]);
  });

  it('answers SPOT_NOT_FOUND 404 and NO_FLOWER 404', async () => {
    const spot = await plantFlower(server, minji, { spotId: 't0-0' });
    expect([spot.status, errorCodeOf(spot)]).toEqual([404, 'SPOT_NOT_FOUND']);
    const none = await writeMessage(server, minji, { text: '글' });
    expect([none.status, errorCodeOf(none)]).toEqual([404, 'NO_FLOWER']);
  });
});
