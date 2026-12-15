// The flower feature off inside the real apps/web composition (BR1.6, functional-spec W9):
// U4's start read keeps failing, yet the server starts and the other Units work. Real C1
// and C6 check first (401 / NOT_ADMIN), then U4 answers FLOWERS_UNAVAILABLE (503); U3's
// guest list still answers with the 꽃·메시지 column empty; deleting a guest still runs
// U4's step, straight from the database.
// compose.ts passes no start timers, so this file really waits the 1 s and 2 s between
// reads once (about 3 s); every other off case is in tests/http/flowers-off.test.ts.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  adminCookie,
  call,
  deleteGuest,
  errorCodeOf,
  readFlowers,
  registerGuest,
  startTestServer,
  valueOf,
  type TestServer,
} from '../support/test-server';
import { createTestDatabase, type TestDatabase } from '../support/test-db';

/** The test database, except that U4's start read (flower LEFT JOIN flower_message) fails. */
function withFailingFlowerRead(db: TestDatabase): TestDatabase {
  return {
    ...db,
    query: (sql, params) =>
      sql.includes('FROM flower f LEFT JOIN')
        ? Promise.reject(Object.assign(new Error('read timeout'), { code: '57014' }))
        : db.query(sql, params),
  };
}

describe('the composed server with the flower feature off (BR1.6)', () => {
  let db: TestDatabase;
  let server: TestServer;

  beforeAll(async () => {
    db = await createTestDatabase();
    server = await startTestServer({ db: withFailingFlowerRead(db) });
  }, 20_000);
  afterAll(async () => {
    await server.close();
    await db.close();
  });

  it('starts, with U4 off and the reason in the log', () => {
    expect(server.composed.u4.flowers).toBe('off');
    expect(server.logger.events()).toContain('flowers.disabled');
    expect(server.logger.events()).not.toContain('flowers.loaded');
    const steps = server.logger.lines.find((l) => l.obj.event === 'deletion.steps_registered');
    expect(steps?.obj.steps).toContain('records.flowers-messages');
  });

  it('lets a guest in as usual and answers the flower read 503 only after the guest check', async () => {
    const minji = await registerGuest(server, '민지');
    const unchecked = await call(server, 'GET', '/api/flowers');
    expect(unchecked.status).toBe(401);
    const read = await readFlowers(server, minji);
    expect(read.status).toBe(503);
    expect(errorCodeOf(read)).toBe('FLOWERS_UNAVAILABLE');
  });

  it('answers the admin message list 503 after the admin check, and keeps the guest list working', async () => {
    const sua = await registerGuest(server, '수아');
    const asGuest = await call(server, 'GET', '/admin/api/messages', { cookie: sua.cookie });
    expect(errorCodeOf(asGuest)).toBe('NOT_ADMIN');
    const { cookie } = await adminCookie(server);
    const messages = await call(server, 'GET', '/admin/api/messages', { cookie });
    expect(messages.status).toBe(503);
    expect(errorCodeOf(messages)).toBe('FLOWERS_UNAVAILABLE');

    const guests = await call(server, 'GET', '/admin/api/guests', { cookie });
    expect(guests.status).toBe(200);
    expect(
      server.logger.lines.find(
        (l) => l.obj.event === 'admin.record_count_failed' && l.obj.columnId === 'flowers-messages',
      )?.obj.code,
    ).toBe('INTERNAL');
  });

  it("deletes a guest's flower and message from the database through U3's deletion", async () => {
    const junho = await registerGuest(server, '준호');
    await db.query("INSERT INTO flower VALUES ('f-junho', $1, 't17-10', now())", [junho.guestId]);
    await db.query(
      "INSERT INTO flower_message (message_id, flower_id, text, created_at, updated_at) VALUES ('m-junho', 'f-junho', '지워질 글', now(), now())",
    );
    const { cookie } = await adminCookie(server);
    const deletion = valueOf<{ stepsDone: string[]; stepsSkipped: string[] }>(
      await deleteGuest(server, cookie, junho.guestId),
    );
    expect(deletion.stepsDone).toContain('records.flowers-messages');
    expect(deletion.stepsSkipped).not.toContain('records.flowers-messages');
    const left = await db.query<{ n: number }>(
      'SELECT (SELECT count(*) FROM flower WHERE guest_id = $1)::int + (SELECT count(*) FROM flower_message WHERE message_id = $2)::int AS n',
      [junho.guestId, 'm-junho'],
    );
    expect(left.rows[0]?.n).toBe(0);
  });
});
