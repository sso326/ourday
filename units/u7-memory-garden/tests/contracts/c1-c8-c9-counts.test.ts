// The confirm counts (rules.md BR4.3; entities.md BulkDeletionStatus.counts; code generation
// plan Step 12): guests = C1 listGuests, flowers = C8 countFlowers.planted, photos = the sum
// of C9 countPhotosByGuest over those guests (pending and rejected included). None of the
// three is called before C6 requireAdmin passed (BR5.1). Written before the U7 implementation.
import { afterEach, describe, expect, it } from 'vitest';
import { ADMIN_COOKIE, ADMIN_ID, startHarness, type Harness } from '../support/module-harness';
import { AFTER_WEDDING } from '../support/manual-clock';
import {
  adminCookie,
  fillGarden,
  retentionStatus,
  startTestServer,
  valueOf,
  type RetentionStatusBody,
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

const getStatus = (h: Harness, cookie?: string) =>
  fetch(`${h.baseUrl}/admin/api/retention`, { headers: cookie ? { cookie } : {} });

describe('C1, C8 and C9 counts for the delete-all confirm', () => {
  it('counts guests with C1 listGuests (for the admin), flowers with C8 and photos as the C9 sum', async () => {
    harness = await startHarness({ guests: 4, flowers: 3, photosPerGuest: 2 });
    const answer = await getStatus(harness, ADMIN_COOKIE);
    expect(answer.status).toBe(200);
    const body = (await answer.json()) as { value: RetentionStatusBody };
    expect(body.value.counts).toEqual({ guests: 4, flowers: 3, photos: 8 });
    expect(harness.calls.listGuests).toEqual([ADMIN_ID]);
    expect(harness.calls.countPhotosByGuest).toEqual([['g1', 'g2', 'g3', 'g4']]);
  });

  it('calls none of the three before requireAdmin passes', async () => {
    harness = await startHarness({ admin: 'NOT_ADMIN' });
    expect((await getStatus(harness, ADMIN_COOKIE)).status).toBe(403);
    expect(harness.calls.requireAdmin).toBe(1);
    expect(harness.calls.listGuests).toEqual([]);
    expect(harness.calls.countFlowers).toBe(0);
    expect(harness.calls.countPhotosByGuest).toEqual([]);
    expect(harness.calls.latestAllDeletion).toBe(0);
  });

  it('a count that cannot be read gives counts null; the status still answers', async () => {
    harness = await startHarness({ countsFail: true });
    const body = (await (await getStatus(harness, ADMIN_COOKIE)).json()) as {
      value: RetentionStatusBody;
    };
    expect(body.value.counts).toBeNull();
    expect(body.value.phase).toBe('open');
  });

  it('the real composition counts pending and rejected photos too (three guests, two flowers, three photos)', async () => {
    server = await startTestServer({ clockStart: AFTER_WEDDING });
    const { cookie } = await adminCookie(server);
    await fillGarden(server, cookie);
    const status = valueOf<RetentionStatusBody>(await retentionStatus(server, cookie));
    expect(status.counts).toEqual({ guests: 3, flowers: 2, photos: 3 });
    expect(status.phase).toBe('before');
  });
});
