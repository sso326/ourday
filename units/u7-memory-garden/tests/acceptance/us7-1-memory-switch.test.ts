// US7.1 Memory Garden으로 바꾸기, server side of the Given/When/Then (stories.md AC7.1.1 to
// AC7.1.3; rules.md BR1.1, BR1.2, BR1.4, BR5.1). Written before the U7 implementation (code
// generation plan Step 12). The screen side is tests/client/acceptance/us7-1-memory-screen.
import { afterEach, describe, expect, it } from 'vitest';
import { AFTER_WEDDING } from '../support/manual-clock';
import {
  adminCookie,
  changeMode,
  deleteAll,
  errorCodeOf,
  fillGarden,
  memoryOn,
  registerGuest,
  retentionStatus,
  startTestServer,
  type TestServer,
} from '../support/test-server';
import { connectGuest, isMode } from '../support/ws-client';

let server: TestServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

/** What the garden holds, read through the contracts the way U7 reads it (C8, C9). */
async function gardenCounts(s: TestServer) {
  const planted = await s.composed.u4.recordsRead.countFlowers();
  const flowers = await s.composed.u4.recordsRead.listVisibleFlowers();
  const photos = await s.composed.u5?.photosRead.listApprovedPhotos();
  if (!planted.ok || !flowers.ok || !photos?.ok) throw new Error('could not count the garden');
  return {
    planted: planted.value.planted,
    shownMessages: flowers.value.filter((f) => f.message !== null).length,
    approvedPhotos: photos.value.length,
  };
}

describe('US7.1 Memory Garden으로 바꾸기 (server)', () => {
  it('AC7.1.1 Given two guests in the garden, When the admin switches to Memory Garden, Then both connections get gardenStateChanged memory', async () => {
    server = await startTestServer({ clockStart: AFTER_WEDDING });
    const { cookie } = await adminCookie(server);
    const a = await registerGuest(server, '수아');
    const b = await registerGuest(server, '민준');
    const first = await connectGuest(server, a.cookie);
    const second = await connectGuest(server, b.cookie);
    await memoryOn(server, cookie);
    await expect(first.waitFor(isMode('memory'))).resolves.toBeTruthy();
    await expect(second.waitFor(isMode('memory'))).resolves.toBeTruthy();
    await first.close();
    await second.close();
  });

  it('AC7.1.2 Given a guest cookie, When it calls the mode change or the U7 admin API, Then each is NOT_ADMIN and the mode stays', async () => {
    server = await startTestServer({ clockStart: AFTER_WEDDING });
    const guest = await registerGuest(server, '수아');
    expect(errorCodeOf(await changeMode(server, guest.cookie, 'memory'))).toBe('NOT_ADMIN');
    expect(errorCodeOf(await retentionStatus(server, guest.cookie))).toBe('NOT_ADMIN');
    expect(errorCodeOf(await deleteAll(server, guest.cookie))).toBe('NOT_ADMIN');
    expect(errorCodeOf(await retentionStatus(server, null))).toBe('NOT_ADMIN');
    const state = await server.composed.u3.gardenState.getGardenState();
    expect(state.ok && state.value.mode).toBe('normal');
  });

  it('AC7.1.3 Given flowers, a hidden message and photos in three states, When the mode becomes memory, Then the flower, shown-message and approved-photo counts are the same', async () => {
    server = await startTestServer({ clockStart: AFTER_WEDDING });
    const { cookie } = await adminCookie(server);
    await fillGarden(server, cookie);
    const before = await gardenCounts(server);
    expect(before).toEqual({ planted: 2, shownMessages: 1, approvedPhotos: 1 });
    await memoryOn(server, cookie);
    expect(await gardenCounts(server)).toEqual(before);
  });
});
