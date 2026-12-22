// Failure cases of delete-all on the real composition (rules.md BR4.2, BR4.4, BR4.7;
// team.md Testing Posture "실패 상황"; code generation plan Step 14).
import { afterEach, describe, expect, it } from 'vitest';
import { BEFORE_CLOSE, CLOSES_AT } from '../support/manual-clock';
import {
  adminCookie,
  deleteAll,
  fillGarden,
  loginAdmin,
  registerGuest,
  retentionStatus,
  settledStatus,
  startTestServer,
  valueOf,
  type RetentionStatusBody,
  type TestServer,
} from '../support/test-server';
import { createTestDatabase, guestTableCounts, type TestDatabase } from '../support/test-db';
import { connectGuest } from '../support/ws-client';

const servers: TestServer[] = [];
let sharedDb: TestDatabase | null = null;
afterEach(async () => {
  for (const s of servers.splice(0)) await s.close();
  await sharedDb?.close();
  sharedDb = null;
});

async function start(options: Parameters<typeof startTestServer>[0] = {}) {
  const server = await startTestServer(options);
  servers.push(server);
  return server;
}

const stepsDoneLogged = (s: TestServer) =>
  s.logger.find('deletion.step_done').map((l) => String(l.obj.stepId));

describe('delete-all failure cases', () => {
  it('a failed photo step shows failed; running again goes on from it with the same deletionId to done', async () => {
    const server = await start({ clockStart: BEFORE_CLOSE });
    const { cookie } = await adminCookie(server);
    await fillGarden(server, cookie);
    server.clock.setWall(CLOSES_AT);
    const storage = server.storage;
    if (!storage) throw new Error('no store');
    storage.fail.list = () => true;
    await deleteAll(server, cookie);
    const failed = await settledStatus(server, cookie);
    expect(failed).toMatchObject({ phase: 'failed', failedStep: 'photos.photos' });
    expect(server.logger.find('retention.delete_all.failed')[0]?.obj).toMatchObject({
      deletionId: failed.deletionId,
      stepId: 'photos.photos',
      code: 'STEP_FAILED',
    });

    storage.fail.list = undefined;
    expect((await deleteAll(server, cookie)).status).toBe(202);
    const done = await settledStatus(server, cookie);
    expect(done).toMatchObject({ phase: 'done', deletionId: failed.deletionId, failedStep: null });
    expect(Object.values(await guestTableCounts(server.db)).every((n) => n === 0)).toBe(true);
    expect(server.logger.find('retention.delete_all.start')[1]?.obj.deletionId).toBe(
      failed.deletionId,
    );
  });

  it('after a restart mid-run the run shows failed with no step ("stopped"), and running again finishes it', async () => {
    sharedDb = await createTestDatabase();
    const first = await start({ clockStart: BEFORE_CLOSE, db: sharedDb, openPhotoUploads: true });
    const { admin, cookie } = await adminCookie(first);
    await fillGarden(first, cookie);
    first.clock.setWall(CLOSES_AT);
    const storage = first.storage;
    if (!storage) throw new Error('no store');
    // The photo store never answers: the server "goes down" during the photo step.
    storage.deletePrefix = () => new Promise(() => undefined);
    await deleteAll(first, cookie);
    const running = valueOf<RetentionStatusBody>(await retentionStatus(first, cookie));
    expect(running.phase).toBe('running');

    const second = await start({ db: sharedDb, clock: first.clock });
    const secondCookie = await loginAdmin(second, admin);
    const stopped = valueOf<RetentionStatusBody>(await retentionStatus(second, secondCookie));
    expect(stopped).toMatchObject({ phase: 'failed', failedStep: null, completedAt: null });
    expect((await deleteAll(second, secondCookie)).status).toBe(202);
    const done = await settledStatus(second, secondCookie);
    expect(done).toMatchObject({ phase: 'done', deletionId: stopped.deletionId });
  });

  it('two POSTs at once, or a press after done, run every step once', async () => {
    const server = await start({ clockStart: BEFORE_CLOSE });
    const { cookie } = await adminCookie(server);
    await fillGarden(server, cookie);
    server.clock.setWall(CLOSES_AT);
    const answers = await Promise.all([deleteAll(server, cookie), deleteAll(server, cookie)]);
    expect(answers.map((a) => a.status)).toEqual([202, 202]);
    const done = await settledStatus(server, cookie);
    expect(done.phase).toBe('done');
    expect(stepsDoneLogged(server)).toEqual([
      'identity.revoke-access',
      'records.flowers-messages',
      'photos.photos',
      'identity.delete',
    ]);
    expect(server.logger.find('retention.delete_all.start')).toHaveLength(1);
    expect((await deleteAll(server, cookie)).status).toBe(202);
    expect((await settledStatus(server, cookie)).deletionId).toBe(done.deletionId);
    expect(stepsDoneLogged(server)).toHaveLength(4);
    expect(server.logger.find('retention.delete_all.already_done').length).toBeGreaterThan(0);
  });

  it('with U5 on but no photo store, the photo step fails (it is registered and cannot run)', async () => {
    const server = await start({ clockStart: CLOSES_AT, photos: 'off' });
    const { cookie } = await adminCookie(server);
    await deleteAll(server, cookie);
    const status = await settledStatus(server, cookie);
    expect(status).toMatchObject({ phase: 'failed', failedStep: 'photos.photos' });
  });

  it('the first step closes every guest connection (realtime)', async () => {
    const server = await start({ clockStart: BEFORE_CLOSE });
    const { cookie } = await adminCookie(server);
    const guest = await registerGuest(server, '수아');
    const connection = await connectGuest(server, guest.cookie);
    server.clock.setWall(CLOSES_AT);
    await deleteAll(server, cookie);
    await settledStatus(server, cookie);
    const closed = await connection.closed;
    expect(closed.code).not.toBe(1000);
  });

  it('logs no nickname, message text, photo address or cookie', async () => {
    const server = await start({ clockStart: BEFORE_CLOSE });
    const { cookie } = await adminCookie(server);
    const garden = await fillGarden(server, cookie);
    server.clock.setWall(CLOSES_AT);
    await deleteAll(server, cookie);
    await settledStatus(server, cookie);
    await retentionStatus(server, cookie);
    const u7Lines = JSON.stringify(
      server.logger.lines.filter((l) => String(l.obj.event ?? '').startsWith('retention.')),
    );
    for (const guest of garden.guests) {
      expect(u7Lines).not.toContain(guest.nickname);
      expect(u7Lines).not.toContain(guest.guestId);
      expect(u7Lines).not.toContain(guest.cookie.split('=')[1] ?? 'x');
    }
    expect(u7Lines).not.toContain(garden.shownText);
    expect(u7Lines).not.toContain('photos/');
    expect(u7Lines).not.toContain(cookie.split('=')[1] ?? 'x');
  });
});
