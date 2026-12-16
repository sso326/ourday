// US6.3 예식장 큰 화면, server side of the Given/When/Then (stories.md AC6.3.2, AC6.3.3).
// AC6.3.1 (the landscape screen) is checked by hand; the screen side of AC6.3.3 is
// tests/client/acceptance/us6-3-venue.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  call,
  festivalOn,
  hideMessage,
  plantFlower,
  registerGuest,
  startTestServer,
  valueOf,
  venueFrame,
  type FramePoolBody,
  type TestServer,
} from '../support/test-server';
import { connectVenue, isType } from '../support/ws-client';

let server: TestServer;
beforeEach(async () => {
  server = await startTestServer();
});
afterEach(async () => {
  await server.close();
});

describe('US6.3 예식장 큰 화면 (server)', () => {
  it('AC6.3.2 Given no admin login, When /admin/venue is opened, Then it goes to the admin login screen', async () => {
    const page = await call(server, 'GET', '/admin/venue', { origin: null });
    expect(page.status).toBe(302);
    expect(page.headers.location).toBe('/admin');
    expect(page.text).not.toContain('venue-root');
  });

  it('AC6.3.2 Given a guest cookie only, When /admin/venue is opened, Then it also goes to the login screen', async () => {
    const guest = await registerGuest(server, '수아');
    const page = await call(server, 'GET', '/admin/venue', { cookie: guest.cookie, origin: null });
    expect(page.status).toBe(302);
    expect(page.headers.location).toBe('/admin');
  });

  it('AC6.3.2 Given an admin login, When /admin/venue is opened, Then the venue page is served, not cached', async () => {
    const { cookie } = await adminCookie(server);
    const page = await call(server, 'GET', '/admin/venue', { cookie, origin: null });
    expect(page.status).toBe(200);
    expect(page.headers['content-type']).toMatch(/text\/html/);
    expect(page.headers['cache-control']).toBe('no-store');
    expect(page.text).toContain('venue-root');
  });

  it('AC6.3.3 Given the venue screen in the Festival, When a message is hidden, Then the venue connection is told at once and the next venue read leaves it out', async () => {
    const { cookie } = await adminCookie(server);
    const a = await registerGuest(server, '수아');
    const planted = await plantFlower(server, a, '숨길 메시지');
    await festivalOn(server, cookie);
    const venue = await connectVenue(server, cookie);
    expect(valueOf<FramePoolBody>(await venueFrame(server, cookie)).messages).toHaveLength(1);

    await hideMessage(server, cookie, planted.messageId ?? '');
    const hidden = await venue.waitFor(isType('messageHidden'));
    expect(hidden.payload).toMatchObject({ messageId: planted.messageId });
    expect(JSON.stringify(hidden)).not.toContain('숨길 메시지');
    expect(valueOf<FramePoolBody>(await venueFrame(server, cookie)).messages).toEqual([]);
    await venue.close();
  });
});
