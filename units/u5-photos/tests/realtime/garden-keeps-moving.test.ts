// The garden keeps moving while photos are processed (BR2.7, team.md realtime test), and
// the photo-upload switch reaches every guest in the garden (AC5.3.1). Plan Step 15.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  registerGuest,
  setUploads,
  startTestServer,
  uploadPhoto,
  type TestGuest,
  type TestServer,
} from '../support/test-server';
import { jpegPhoto } from '../support/test-photos';
import { holdPuts } from '../support/test-storage';
import {
  connectReady,
  isType,
  type GardenTestClient,
  type ReceivedMessage,
} from '../support/ws-client';

const movedBy = (guestId: string) => (m: ReceivedMessage) =>
  m.type === 'presenceMoved' && m.payload?.guestId === guestId;

async function until(check: () => boolean, tries = 1_000): Promise<void> {
  for (let i = 0; i < tries; i += 1) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error('condition not reached');
}

describe('garden realtime while photos come in', () => {
  let server: TestServer;
  let a: TestGuest;
  let b: TestGuest;
  let clientA: GardenTestClient;
  let clientB: GardenTestClient;
  beforeEach(async () => {
    server = await startTestServer();
    a = await registerGuest(server, '민지');
    b = await registerGuest(server, '하늘');
    clientA = await connectReady(server, a.cookie);
    clientB = await connectReady(server, b.cookie);
  });
  afterEach(async () => {
    await Promise.all([clientA.close(), clientB.close()]);
    await server.close();
  });

  const yOf = (m: ReceivedMessage) => (m.payload?.position as { y?: number } | undefined)?.y;

  /**
   * A moves, B sees it; B moves, A sees it; each within 2 seconds. Steps stay small and
   * near the entrance (U1's move guard drops jumps and blocked tiles), and the clock
   * moves a second each time (U1's 10 moves a second limit).
   */
  async function exchangeMoves(step: number): Promise<void> {
    server.clock.advance(1_000);
    const y = 526 - step * 2;
    clientA.send({ type: 'presenceMove', payload: { x: 560, y } });
    const seenByB = await clientB.waitFor((m) => movedBy(a.guestId)(m) && yOf(m) === y, 2_000);
    expect(seenByB.payload).toMatchObject({ guestId: a.guestId, position: { x: 560, y } });
    clientB.send({ type: 'presenceMove', payload: { x: 561, y } });
    await clientA.waitFor((m) => movedBy(b.guestId)(m) && yOf(m) === y, 2_000);
  }

  it('two guests keep receiving each other while two large photos are processed and two more wait', async () => {
    const uploaders = await Promise.all(
      ['준호', '서연', '도윤', '하은'].map((n) => registerGuest(server, n)),
    );
    const big = await jpegPhoto({ width: 3000, height: 2000, gps: true });
    if (!server.storage) throw new Error('no storage');
    const hold = holdPuts(server.storage);
    const uploads = uploaders.map((guest) => uploadPhoto(server, guest, big));

    // While sharp is working on the first two.
    await exchangeMoves(1);
    await exchangeMoves(2);
    // Both slots are now held at the store step and two requests are waiting for a slot.
    await until(() => hold.waiting() === 2);
    await exchangeMoves(3);

    hold.release();
    const answers = await Promise.all(uploads);
    expect(answers.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    await exchangeMoves(4);
  });

  it('changing the photo-upload switch sends gardenStateChanged to both guests', async () => {
    const { cookie } = await adminCookie(server);
    await setUploads(server, cookie, false);
    const [toA, toB] = await Promise.all([
      clientA.waitFor(isType('gardenStateChanged')),
      clientB.waitFor(isType('gardenStateChanged')),
    ]);
    expect(toA.payload).toMatchObject({ photoUploadsOpen: false });
    expect(toB.payload).toMatchObject({ photoUploadsOpen: false });
  });
});
