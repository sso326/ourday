// US7.2 Memory Garden 보기, server side of the Given/When/Then (stories.md AC7.2.1 to AC7.2.3;
// rules.md BR2.1, BR2.3 to BR2.5). Written before the U7 implementation (code generation plan
// Step 12). The screen side is tests/client/acceptance/us7-2-memory-dock.
import { afterEach, describe, expect, it } from 'vitest';
import { AFTER_WEDDING } from '../support/manual-clock';
import {
  adminCookie,
  bootOf,
  call,
  errorCodeOf,
  fillGarden,
  memoryOn,
  nextSpotId,
  registerGuest,
  sendHttp,
  sendPhoto,
  startTestServer,
  valueOf,
  type TestServer,
} from '../support/test-server';
import { connectGuest, isType } from '../support/ws-client';

let server: TestServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

describe('US7.2 Memory Garden 보기 (server)', () => {
  it('AC7.2.1 Given Memory Garden, When a guest reads the flowers and the photo collection, Then hidden message text and photos not approved are not there', async () => {
    server = await startTestServer({ clockStart: AFTER_WEDDING });
    const { cookie } = await adminCookie(server);
    const garden = await fillGarden(server, cookie);
    await memoryOn(server, cookie);
    const viewer = garden.guests[2];
    if (!viewer) throw new Error('no guest');

    const flowers = await call(server, 'GET', '/api/flowers', { cookie: viewer.cookie });
    const list = valueOf<{ flowers: Array<{ message: { text: string } | null }> }>(flowers);
    expect(list.flowers).toHaveLength(2);
    expect(flowers.text).toContain(garden.shownText);
    expect(flowers.text).not.toContain(garden.hiddenText);

    const photos = await call(server, 'GET', '/api/photos', { cookie: viewer.cookie });
    const collection = valueOf<{ photos: Array<{ photoId: string }> }>(photos);
    expect(collection.photos.map((p) => p.photoId)).toEqual([garden.photos?.approved]);
    expect(photos.text).not.toContain(garden.photos?.pending ?? 'x');
    expect(photos.text).not.toContain(garden.photos?.rejected ?? 'x');
  });

  it('AC7.2.2 Given Memory Garden, When a guest plants, writes or edits a message, or uploads a photo, Then each is MODE_CLOSED', async () => {
    server = await startTestServer({ clockStart: AFTER_WEDDING });
    const { cookie } = await adminCookie(server);
    const garden = await fillGarden(server, cookie);
    await memoryOn(server, cookie);
    const [planter, , newcomer] = garden.guests;
    if (!planter || !newcomer) throw new Error('no guest');

    const plant = await call(server, 'POST', '/api/flowers', {
      cookie: newcomer.cookie,
      body: { spotId: nextSpotId(), message: '늦었지만 축하해요' },
    });
    expect(errorCodeOf(plant)).toBe('MODE_CLOSED');
    const edit = await call(server, 'POST', '/api/flowers/mine/message', {
      cookie: planter.cookie,
      body: { text: '고친 메시지' },
    });
    expect(errorCodeOf(edit)).toBe('MODE_CLOSED');
    expect(errorCodeOf(await sendPhoto(server, newcomer))).toBe('MODE_CLOSED');
  });

  it('AC7.2.3 Given Memory Garden, When the garden page loads, Then the wedding info is in the garden state, and a new guest can still register and join', async () => {
    server = await startTestServer({ clockStart: AFTER_WEDDING });
    const { cookie } = await adminCookie(server);
    await memoryOn(server, cookie);
    const boot = bootOf(await sendHttp(`${server.baseUrl}/garden`));
    expect(boot.gardenState?.mode).toBe('memory');
    expect(boot.gardenState?.weddingInfo.weddingDate).toBe('2027-02-27');
    expect(boot.gardenState?.weddingInfo.invitationUrl).toBeTruthy();
    expect(boot.gardenState?.weddingInfo.venueName).toBeTruthy();

    const late = await registerGuest(server, '늦은하객');
    const connection = await connectGuest(server, late.cookie);
    expect(connection.messages.some(isType('sessionReady'))).toBe(true);
    await connection.close();
  });
});
