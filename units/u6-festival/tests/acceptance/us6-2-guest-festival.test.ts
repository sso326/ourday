// US6.2 하객 Festival 화면, server side of the Given/When/Then (stories.md AC6.2.2, AC6.2.4).
// The screen side (AC6.2.1, AC6.2.3, AC6.2.4) is tests/client/acceptance/us6-2-guest-festival.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  errorCodeOf,
  festivalOn,
  guestFrame,
  hideMessage,
  plantFlower,
  registerGuest,
  reviewPhoto,
  startTestServer,
  uploadPhoto,
  valueOf,
  type FramePoolBody,
  type TestServer,
} from '../support/test-server';

let server: TestServer;
beforeEach(async () => {
  server = await startTestServer();
});
afterEach(async () => {
  await server.close();
});

describe('US6.2 하객 Festival 화면 (server)', () => {
  it('AC6.2.2 Given a hidden message and a photo not yet approved, When a guest reads the frame in the Festival, Then neither is in it', async () => {
    const { cookie } = await adminCookie(server);
    const a = await registerGuest(server, '수아');
    const b = await registerGuest(server, '민준');
    const hidden = await plantFlower(server, a, '보이면 안 되는 말');
    await plantFlower(server, b, '보여도 되는 말');
    await hideMessage(server, cookie, hidden.messageId ?? '');
    const waiting = await uploadPhoto(server, b, cookie);
    await festivalOn(server, cookie);

    const frame = await guestFrame(server, b);
    const pool = valueOf<FramePoolBody>(frame);
    expect(pool.messages.map((m) => m.text)).toEqual(['보여도 되는 말']);
    expect(frame.text).not.toContain('보이면 안 되는 말');
    expect(frame.text).not.toContain(waiting);
  });

  it('AC6.2.4 Given no message and no approved photo, When a guest reads the frame in the Festival, Then the lists are empty (the screen draws no frame)', async () => {
    const { cookie } = await adminCookie(server);
    const a = await registerGuest(server, '수아');
    const photo = await uploadPhoto(server, a, cookie);
    await reviewPhoto(server, cookie, photo, 'rejected');
    await festivalOn(server, cookie);
    expect(valueOf<FramePoolBody>(await guestFrame(server, a))).toMatchObject({
      mode: 'festival',
      messages: [],
      photos: [],
    });
  });

  it('BR7.1 Given no guest access, When the frame is read, Then it is refused before anything is read', async () => {
    const { cookie } = await adminCookie(server);
    await festivalOn(server, cookie);
    const anonymous = await guestFrame(server, null);
    expect(anonymous.status).toBe(401);
    expect(errorCodeOf(anonymous)).toBe('NO_CREDENTIAL');
  });
});
