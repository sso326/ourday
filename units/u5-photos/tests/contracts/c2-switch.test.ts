// C2 photo-upload switch: U5's admin API calls U3's setPhotoUploadsOpen and U3 tells the
// guests (BR4.5). Written before the U5 implementation (plan Step 7).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GardenState } from '@contracts/garden-state';
import {
  adminCookie,
  registerGuest,
  setUploads,
  startTestServer,
  valueOf,
  type TestServer,
} from '../support/test-server';
import { connectReady, isType } from '../support/ws-client';

describe('C2 photo-upload switch through U5', () => {
  let server: TestServer;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  it('changes U3 garden state (the value lives in U3, not U5) and answers the new GardenState', async () => {
    const { cookie } = await adminCookie(server);
    const closed = valueOf<GardenState>(await setUploads(server, cookie, false));
    expect(closed.photoUploadsOpen).toBe(false);
    expect(await server.composed.u3.gardenState.getGardenState()).toMatchObject({
      ok: true,
      value: { photoUploadsOpen: false },
    });

    const opened = valueOf<GardenState>(await setUploads(server, cookie, true));
    expect(opened.photoUploadsOpen).toBe(true);
    expect(await server.composed.u3.gardenState.getGardenState()).toMatchObject({
      ok: true,
      value: { photoUploadsOpen: true },
    });
  });

  it('sends gardenStateChanged to guests in the garden', async () => {
    const minji = await registerGuest(server, '민지');
    const watcher = await connectReady(server, minji.cookie);
    try {
      const { cookie } = await adminCookie(server);
      await setUploads(server, cookie, false);
      const changed = await watcher.waitFor(isType('gardenStateChanged'));
      expect(changed.payload).toMatchObject({ photoUploadsOpen: false });
    } finally {
      await watcher.close();
    }
  });

  it('logs photos.uploads_toggled with the admin id and the new value', async () => {
    const { admin, cookie } = await adminCookie(server);
    await setUploads(server, cookie, false);
    expect(server.logger.find('photos.uploads_toggled')[0]?.obj).toMatchObject({
      adminId: admin.adminId,
      open: false,
    });
  });

  it('succeeds without a change when the switch already has that value', async () => {
    const { cookie } = await adminCookie(server);
    const again = await setUploads(server, cookie, true);
    expect(again.status).toBe(200);
    expect(valueOf<GardenState>(again).photoUploadsOpen).toBe(true);
  });
});
