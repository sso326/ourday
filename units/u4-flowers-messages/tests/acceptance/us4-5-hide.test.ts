// US4.5 부적절한 메시지 숨기기 (FR7.2). Written before the implementation (plan Step 11).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
  type FlowerView,
  type GuestFlowers,
  type TestGuest,
  type TestServer,
} from '../support/test-server';
import { connectReady, isType, type GardenTestClient } from '../support/ws-client';

const HIDDEN_TEXT = '숨겨야 할 글';

describe('US4.5 hide an inappropriate message', () => {
  let server: TestServer;
  let minji: TestGuest;
  let watcher: GardenTestClient;
  let flower: FlowerView;
  let messageId: string;
  let cookie: string;

  beforeEach(async () => {
    server = await startTestServer();
    minji = await registerGuest(server, '민지');
    watcher = await connectReady(server, (await registerGuest(server, '수아')).cookie);
    flower = valueOf<{ flower: FlowerView }>(
      await plantFlower(server, minji, { spotId: 't17-10', message: HIDDEN_TEXT }),
    ).flower;
    messageId = flower.message?.messageId ?? '';
    cookie = (await adminCookie(server)).cookie;
  });
  afterEach(async () => {
    await watcher.close();
    await server.close();
  });

  const hide = () => call(server, 'POST', `/admin/api/messages/${messageId}/hide`, { cookie });
  const show = () => call(server, 'POST', `/admin/api/messages/${messageId}/show`, { cookie });

  it('AC4.5.1 Given a visible message, When an admin hides it, Then guests no longer read it and get messageHidden', async () => {
    expect((await hide()).status).toBe(200);
    const hidden = await watcher.waitFor(isType('messageHidden'));
    expect(hidden.payload).toEqual({ messageId, flowerId: flower.flowerId });
    const read = valueOf<GuestFlowers>(await readFlowers(server, minji));
    expect(read.flowers[0]?.message).toBeNull();
    expect(server.logger.lines.find((l) => l.obj.event === 'messages.hidden')?.obj).toMatchObject({
      messageId,
    });
  });

  it('AC4.5.2 Given a hidden message, Then its text is in no guest read, C8, realtime message or author answer', async () => {
    await hide();
    await watcher.waitFor(isType('messageHidden'));
    const authorRead = await readFlowers(server, minji);
    expect(authorRead.text).not.toContain(HIDDEN_TEXT);
    const c8 = await server.composed.u4.recordsRead.listVisibleFlowers();
    expect(JSON.stringify(c8)).not.toContain(HIDDEN_TEXT);
    // The author cannot edit a hidden message, and the refusal does not echo it.
    const edit = await writeMessage(server, minji, { text: '다른 글' });
    expect(errorCodeOf(edit)).toBe('MESSAGE_HIDDEN');
    expect(edit.text).not.toContain(HIDDEN_TEXT);
    // Re-planting returns the flower without the hidden text.
    const again = await plantFlower(server, minji, { spotId: 't16-10' });
    expect(again.text).not.toContain(HIDDEN_TEXT);
    expect(JSON.stringify(watcher.messages)).not.toMatch(/다른 글/);
    expect(server.logger.text()).not.toContain(HIDDEN_TEXT);
  });

  it('AC4.5.2 Given a hide and an edit arriving together, Then no messageUpdated with text follows the messageHidden', async () => {
    await Promise.all([hide(), writeMessage(server, minji, { text: '동시에 고친 글' })]);
    await watcher.waitFor(isType('messageHidden'));
    await watcher.collect(() => true, 300);
    const types = watcher.messages
      .filter((m) => m.type === 'messageHidden' || m.type === 'messageUpdated')
      .map((m) => m.type);
    expect(
      types.indexOf('messageUpdated') === -1 ||
        types.lastIndexOf('messageUpdated') < types.indexOf('messageHidden'),
    ).toBe(true);
    const read = valueOf<GuestFlowers>(await readFlowers(server, minji));
    expect(read.flowers[0]?.message).toBeNull();
  });

  it('AC4.5.3 Given a hidden message, When an admin shows it again, Then guests read it and get messageShown', async () => {
    await hide();
    expect((await show()).status).toBe(200);
    const shown = await watcher.waitFor(isType('messageShown'));
    expect(shown.payload).toEqual({ messageId, flowerId: flower.flowerId, text: HIDDEN_TEXT });
    const read = valueOf<GuestFlowers>(await readFlowers(server, minji));
    expect(read.flowers[0]?.message?.text).toBe(HIDDEN_TEXT);
    // The author can edit again once it is shown.
    expect((await writeMessage(server, minji, { text: '다시 고침' })).status).toBe(200);
  });

  it('AC4.5.4 Given a guest, no login or an ended session, When they call hide, show or the list, Then it is refused', async () => {
    const paths: Array<['GET' | 'POST', string]> = [
      ['GET', '/admin/api/messages'],
      ['POST', `/admin/api/messages/${messageId}/hide`],
      ['POST', `/admin/api/messages/${messageId}/show`],
    ];
    for (const [method, path] of paths) {
      const asGuest = await call(server, method, path, { cookie: minji.cookie });
      expect(errorCodeOf(asGuest)).toBe('NOT_ADMIN');
      const anonymous = await call(server, method, path);
      expect(errorCodeOf(anonymous)).toBe('NOT_ADMIN');
    }
    expect((await call(server, 'POST', '/admin/api/logout', { cookie })).status).toBe(200);
    for (const [method, path] of paths) {
      expect(errorCodeOf(await call(server, method, path, { cookie }))).toBe('NOT_ADMIN');
    }
    expect(valueOf<GuestFlowers>(await readFlowers(server, minji)).flowers[0]?.message?.text).toBe(
      HIDDEN_TEXT,
    );
  });
});
