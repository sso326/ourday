// C7 as U7 uses it (contract-summary C7; rules.md BR4.2, BR4.4; code generation plan Step 12):
// U7 calls runGuestDeletion with scope all, the admin's id, no guest id and requestedOn
// 2028-02-28, and reads the run back through GuestDeletionStatusReader (stepsDone,
// stepsSkipped, failedStep, completedAt). Written before the U7 implementation.
import { afterEach, describe, expect, it } from 'vitest';
import { DELETION_STEP_ORDER } from '@contracts/guest-deletion';
import { ADMIN_COOKIE, ADMIN_ID, startHarness, type Harness } from '../support/module-harness';
import { BEFORE_CLOSE, CLOSES_AT } from '../support/manual-clock';
import {
  adminCookie,
  deleteAll,
  fillGarden,
  settledStatus,
  startTestServer,
  TEST_ORIGIN,
  type TestServer,
} from '../support/test-server';

let server: TestServer | null = null;
let harness: Harness | null = null;
afterEach(async () => {
  await server?.close();
  await harness?.close();
  server = null;
  harness = null;
});

const ALL_STEPS = Object.entries(DELETION_STEP_ORDER)
  .sort(([, a], [, b]) => a - b)
  .map(([id]) => id);

describe('C7 runGuestDeletion and GuestDeletionStatusReader as U7 uses them', () => {
  it('calls C7 once with scope all, the admin id, guestId null and requestedOn 2028-02-28', async () => {
    harness = await startHarness({ clockStart: CLOSES_AT });
    const answer = await fetch(`${harness.baseUrl}/admin/api/retention/delete-all`, {
      method: 'POST',
      headers: { cookie: ADMIN_COOKIE, origin: TEST_ORIGIN, 'content-type': 'application/json' },
      body: '{}',
    });
    expect(answer.status).toBe(202);
    await harness.module.deleteAll.settled();
    expect(harness.calls.runGuestDeletion).toEqual([
      { adminId: ADMIN_ID, scope: 'all', guestId: null, requestedOn: '2028-02-28' },
    ]);
  });

  it('the real C7 records the run for the admin and the status read gives every step, done, with completedAt', async () => {
    server = await startTestServer({ clockStart: BEFORE_CLOSE });
    const { admin, cookie } = await adminCookie(server);
    await fillGarden(server, cookie);
    server.clock.setWall(CLOSES_AT);
    expect((await deleteAll(server, cookie)).status).toBe(202);
    const status = await settledStatus(server, cookie);
    expect(status.stepsDone).toEqual(ALL_STEPS);
    expect(status.stepsSkipped).toEqual([]);
    expect(status.failedStep).toBeNull();
    expect(status.completedAt).toBe(CLOSES_AT);
    const rows = await server.db.query<{
      performed_by: string;
      requested_on: string;
      scope: string;
    }>(
      'SELECT performed_by, requested_on::text AS requested_on, scope FROM deletion_record WHERE scope = $1',
      ['all'],
    );
    expect(rows.rows).toEqual([
      { performed_by: admin.adminId, requested_on: '2028-02-28', scope: 'all' },
    ]);
  });

  it('with U5 left out, the photo step is not registered: the run is done and stepsSkipped names photos.photos', async () => {
    server = await startTestServer({ clockStart: CLOSES_AT, photos: 'none' });
    const { cookie } = await adminCookie(server);
    expect((await deleteAll(server, cookie)).status).toBe(202);
    const status = await settledStatus(server, cookie);
    expect(status.phase).toBe('done');
    expect(status.stepsSkipped).toEqual(['photos.photos']);
    expect(status.stepsDone).toEqual(ALL_STEPS.filter((id) => id !== 'photos.photos'));
    expect(status.warning).toBe(true);
  });

  it('a failing photo step leaves an unfinished run: the status read gives failedStep and no completedAt', async () => {
    server = await startTestServer({ clockStart: BEFORE_CLOSE });
    const { cookie } = await adminCookie(server);
    await fillGarden(server, cookie);
    server.clock.setWall(CLOSES_AT);
    const storage = server.storage;
    if (!storage) throw new Error('no store');
    storage.fail.list = () => true;
    expect((await deleteAll(server, cookie)).status).toBe(202);
    const status = await settledStatus(server, cookie);
    expect(status.phase).toBe('failed');
    expect(status.failedStep).toBe('photos.photos');
    expect(status.completedAt).toBeNull();
    expect(status.stepsDone).toEqual(['identity.revoke-access', 'records.flowers-messages']);
  });
});
