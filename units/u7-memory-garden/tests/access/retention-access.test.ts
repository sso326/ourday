// rules.md BR5.1, BR5.2; team.md Testing Posture "접근 권한": only an admin session reads the
// retention status or starts delete-all, and nothing about one guest leaks.
import { afterEach, describe, expect, it } from 'vitest';
import { BEFORE_CLOSE, CLOSES_AT } from '../support/manual-clock';
import { startHarness, type Harness } from '../support/module-harness';
import {
  adminCookie,
  call,
  deleteAll,
  errorCodeOf,
  fillGarden,
  registerGuest,
  retentionStatus,
  startTestServer,
  type TestServer,
} from '../support/test-server';
import { deletionRecordCount } from '../support/test-db';

let server: TestServer | null = null;
let harness: Harness | null = null;
afterEach(async () => {
  await server?.close();
  await harness?.close();
  server = null;
  harness = null;
});

describe('retention admin access', () => {
  it('a guest cookie, no cookie and a made-up admin cookie are NOT_ADMIN; nothing starts', async () => {
    server = await startTestServer({ clockStart: BEFORE_CLOSE });
    const guest = await registerGuest(server, '수아');
    server.clock.setWall(CLOSES_AT);
    const cookies = [guest.cookie, null, 'ourday_admin=made-up-session-value'];
    for (const cookie of cookies) {
      expect(errorCodeOf(await retentionStatus(server, cookie))).toBe('NOT_ADMIN');
      expect(errorCodeOf(await deleteAll(server, cookie))).toBe('NOT_ADMIN');
    }
    expect(await deletionRecordCount(server.db)).toBe(0);
  });

  it('a guest cookie cannot reach the admin API before the end either', async () => {
    server = await startTestServer({ clockStart: BEFORE_CLOSE });
    const guest = await registerGuest(server, '수아');
    const asAdminPath = await call(server, 'GET', '/admin/api/retention', { cookie: guest.cookie });
    expect(asAdminPath.status).toBe(403);
  });

  it('an expired admin session is SESSION_EXPIRED and reads nothing', async () => {
    harness = await startHarness({ admin: 'SESSION_EXPIRED' });
    const answer = await fetch(`${harness.baseUrl}/admin/api/retention`);
    expect(answer.status).toBe(401);
    expect(harness.calls.listGuests).toEqual([]);
    expect(harness.calls.latestAllDeletion).toBe(0);
  });

  it('when the admin check itself fails it is INTERNAL and nothing else is read', async () => {
    harness = await startHarness({ admin: 'INTERNAL' });
    const answer = await fetch(`${harness.baseUrl}/admin/api/retention/delete-all`, {
      method: 'POST',
    });
    expect(answer.status).toBe(500);
    expect(harness.calls.runGuestDeletion).toEqual([]);
    expect(harness.calls.countFlowers).toBe(0);
  });

  it('the admin answer has counts only: no guest id, nickname, message or photo address', async () => {
    server = await startTestServer({ clockStart: BEFORE_CLOSE });
    const { cookie } = await adminCookie(server);
    const garden = await fillGarden(server, cookie);
    const answer = await retentionStatus(server, cookie);
    for (const guest of garden.guests) {
      expect(answer.text).not.toContain(guest.guestId);
      expect(answer.text).not.toContain(guest.nickname);
    }
    expect(answer.text).not.toContain(garden.shownText);
    expect(answer.text).not.toContain(garden.photos?.approved ?? 'x');
    expect(answer.text).not.toContain('photos/');
  });
});
