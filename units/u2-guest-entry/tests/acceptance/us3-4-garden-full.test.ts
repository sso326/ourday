// US3.4 정원이 가득 참 (AC3.4.2, AC3.4.3) with the default limit of 50 guests.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectGarden, isClosedWith, isType, type GardenTestClient } from '../support/ws-client';
import {
  readBoot,
  registerGuest,
  sendHttp,
  startTestServer,
  type TestGuest,
  type TestServer,
} from '../support/test-server';

describe('US3.4 the garden is full (maxGuests default 50)', () => {
  let server: TestServer;
  const inside: GardenTestClient[] = [];
  const guests: TestGuest[] = [];
  let fiftyFirst: TestGuest;

  beforeAll(async () => {
    server = await startTestServer();
    // U1 allows 30 registrations per minute per source (BR4.4): move the clock between batches.
    for (let i = 0; i < 51; i += 1) {
      if (i > 0 && i % 25 === 0) server.clock.advance(61_000);
      guests.push(await registerGuest(server, `하객${i + 1}`));
    }
    fiftyFirst = guests[50] as TestGuest;
    for (const guest of guests.slice(0, 50)) {
      const client = connectGarden(server, { cookie: guest.cookie });
      inside.push(client);
      await client.waitFor(isType('sessionReady'));
    }
  }, 60_000);
  afterAll(async () => {
    await Promise.all(inside.map((c) => c.close()));
    await server.close();
  });

  it('AC3.4.2 Given 50 guests inside, When the 51st tries to enter, Then GARDEN_FULL and the wedding info on the page is unchanged', async () => {
    expect(server.composed.u1.presence.getPresenceSnapshot()).toMatchObject({
      ok: true,
      value: { count: 50 },
    });
    const late = connectGarden(server, { cookie: fiftyFirst.cookie });
    await late.waitFor(isClosedWith('GARDEN_FULL'));
    await late.closed;

    const page = await sendHttp(`${server.baseUrl}/garden`, {
      headers: { cookie: fiftyFirst.cookie },
    });
    const boot = readBoot(page.text);
    expect(boot.guest).toMatchObject({ guestId: fiftyFirst.guestId });
    expect(boot.gardenState?.weddingInfo).toMatchObject({
      weddingDate: '2027-02-27',
      venueName: '테스트 예식장',
      invitationUrl: 'https://invitation.test/ourday',
    });
  });

  it('AC3.4.3 Given the full notice, When a seat frees up and it tries again, Then it gets in', async () => {
    const leaving = inside.shift();
    await leaving?.close();
    await inside[0]?.waitFor(isType('presenceLeft'));

    const retry = connectGarden(server, { cookie: fiftyFirst.cookie });
    inside.push(retry);
    const ready = await retry.waitFor(isType('sessionReady'));
    expect(ready.payload).toMatchObject({ self: { guestId: fiftyFirst.guestId } });
  });
});
