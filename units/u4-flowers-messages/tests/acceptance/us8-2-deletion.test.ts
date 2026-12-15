// US8.2 하객 기록 지우기, U4 몫 (FR11.3, NFR7). Written before the implementation (plan Step 11).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  adminCookie,
  call,
  deleteGuest,
  plantFlower,
  readFlowers,
  registerGuest,
  startTestServer,
  valueOf,
  type GuestFlowers,
  type TestServer,
} from '../support/test-server';
import { connectReady, isType } from '../support/ws-client';

interface DeletionAnswer {
  deletionId: string;
  stepsDone: string[];
  stepsSkipped: string[];
}

describe('US8.2 delete a guest: flowers and messages', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  it('AC8.2.1 Given a guest with a flower and message, When an admin deletes the guest, Then they are gone everywhere', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    await plantFlower(server, minji, { spotId: 't17-10', message: '지워질 글' });
    await plantFlower(server, junho, { spotId: 't16-10', message: '남을 글' });
    const { cookie } = await adminCookie(server);

    const deletion = valueOf<DeletionAnswer>(await deleteGuest(server, cookie, minji.guestId));
    expect(deletion.stepsDone).toContain('records.flowers-messages');
    expect(deletion.stepsSkipped).not.toContain('records.flowers-messages');

    const stored = await server.db.query<{ n: number }>(
      'SELECT (SELECT count(*) FROM flower WHERE guest_id = $1)::int AS n',
      [minji.guestId],
    );
    expect(stored.rows[0]?.n).toBe(0);
    const guestRead = valueOf<GuestFlowers>(await readFlowers(server, junho));
    expect(guestRead.flowers.map((f) => f.nickname)).toEqual(['준호']);
    const c8 = await server.composed.u4.recordsRead.listVisibleFlowers();
    expect(JSON.stringify(c8)).not.toContain('지워질 글');
    const adminList = await call(server, 'GET', '/admin/api/messages', { cookie });
    expect(adminList.text).not.toContain('지워질 글');
    expect(adminList.text).toContain('남을 글');
  });

  it('AC8.2.1 Given an open garden screen, When the guest is deleted, Then no realtime message is sent and a catch-up read no longer has the flower', async () => {
    const minji = await registerGuest(server, '민지');
    const junho = await registerGuest(server, '준호');
    const watcher = await connectReady(server, junho.cookie);
    try {
      await plantFlower(server, minji, { spotId: 't17-10', message: '지워질 글' });
      await watcher.waitFor(isType('flowerPlanted'));
      const before = valueOf<GuestFlowers>(await readFlowers(server, junho));
      expect(before.flowers).toHaveLength(1);

      const { cookie } = await adminCookie(server);
      await deleteGuest(server, cookie, minji.guestId);
      const flowerMessages = await watcher.collect(
        (m) => m.type.startsWith('flower') || m.type.startsWith('message'),
        300,
      );
      expect(flowerMessages).toEqual([]);
      // Catch-up (BR6.1): the screen reads the list again and the flower is gone.
      const after = valueOf<GuestFlowers>(await readFlowers(server, junho));
      expect(after.flowers).toEqual([]);
    } finally {
      await watcher.close();
    }
  });

  it('Given U4 is composed, Then a U3 deletion record never lists records.flowers-messages as skipped', async () => {
    const minji = await registerGuest(server, '민지');
    const { cookie } = await adminCookie(server);
    const deletion = valueOf<DeletionAnswer>(await deleteGuest(server, cookie, minji.guestId));
    expect(deletion.stepsSkipped).not.toContain('records.flowers-messages');
    const records = valueOf<{ records: Array<{ stepsSkipped: string[] }> }>(
      await call(server, 'GET', '/admin/api/deletions', { cookie }),
    );
    for (const record of records.records) {
      expect(record.stepsSkipped).not.toContain('records.flowers-messages');
    }
  });
});
