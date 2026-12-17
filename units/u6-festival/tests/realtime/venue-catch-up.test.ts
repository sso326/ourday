// The venue screen catches up (BR3.5, BR3.6, FR9.6) and hidden messages leave every frame
// (BR1.6, AC6.3.3). The screen side (choosing thanks from these values) is in
// tests/client/venue; here the server gives the values the screen needs.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  changeMode,
  festivalOn,
  guestFrame,
  hideMessage,
  plantFlower,
  registerGuest,
  startTestServer,
  valueOf,
  venueFrame,
  type FramePoolBody,
  type TestServer,
} from '../support/test-server';
import { connectGuest, connectVenue, isType } from '../support/ws-client';

let server: TestServer;
let cookie: string;
beforeEach(async () => {
  server = await startTestServer();
  cookie = (await adminCookie(server)).cookie;
});
afterEach(async () => {
  await server.close();
});

describe('venue catch-up', () => {
  it('a venue that was away while the Festival ended gets festivalEndedAt on reconnect and on its next read', async () => {
    const venue = await connectVenue(server, cookie);
    await festivalOn(server, cookie);
    await venue.close();
    server.clock.advance(61_000);
    await changeMode(server, cookie, 'normal');

    const back = await connectVenue(server, cookie);
    const ready = back.messages.find(isType('sessionReady'));
    const state = ready?.payload?.gardenState as { mode: string; festivalEndedAt: string | null };
    expect(state.mode).toBe('normal');
    expect(state.festivalEndedAt).not.toBeNull();
    const read = valueOf<FramePoolBody>(await venueFrame(server, cookie));
    expect(read).toMatchObject({ mode: 'normal', festivalEndedAt: state.festivalEndedAt });
    await back.close();
  });

  it('before any Festival the venue read has festivalEndedAt null (the screen shows "곧 핍니다")', async () => {
    expect(valueOf<FramePoolBody>(await venueFrame(server, cookie))).toMatchObject({
      mode: 'normal',
      festivalEndedAt: null,
    });
  });

  it('a Festival restarted after an end keeps the earlier festivalEndedAt while it runs', async () => {
    await festivalOn(server, cookie);
    server.clock.advance(61_000);
    await changeMode(server, cookie, 'normal');
    const ended = valueOf<FramePoolBody>(await venueFrame(server, cookie)).festivalEndedAt;
    server.clock.advance(61_000);
    await festivalOn(server, cookie);
    const again = valueOf<FramePoolBody>(await venueFrame(server, cookie));
    expect(again.mode).toBe('festival');
    expect(again.festivalEndedAt).toBe(ended);
  });
});

describe('messageHidden', () => {
  it('reaches the guest and the venue, and both next reads leave the message out', async () => {
    const a = await registerGuest(server, '수아');
    const keep = await registerGuest(server, '민준');
    const hidden = await plantFlower(server, a, '숨길 말');
    await plantFlower(server, keep, '남길 말');
    await festivalOn(server, cookie);
    const guest = await connectGuest(server, a.cookie);
    const venue = await connectVenue(server, cookie);

    await hideMessage(server, cookie, hidden.messageId ?? '');
    for (const client of [guest, venue]) {
      const message = await client.waitFor(isType('messageHidden'));
      expect(message.payload).toEqual({ messageId: hidden.messageId, flowerId: hidden.flowerId });
    }
    const texts = (pool: FramePoolBody) => pool.messages.map((m) => m.text);
    expect(texts(valueOf<FramePoolBody>(await guestFrame(server, a)))).toEqual(['남길 말']);
    expect(texts(valueOf<FramePoolBody>(await venueFrame(server, cookie)))).toEqual(['남길 말']);
    await Promise.all([guest.close(), venue.close()]);
  });
});
