// project.md Mandated: when U6 cannot read its approved asset list at start, it retries a
// fixed number of times and then only that feature is off. The composed server still starts,
// guests still enter and move, and only the production Festival start is blocked.
import { afterEach, describe, expect, it } from 'vitest';
import { flakyCatalog } from '../support/asset-list';
import { PREVIEW_ENV, PRODUCTION_ENV } from '../support/env';
import {
  adminCookie,
  errorCodeOf,
  festivalStatus,
  registerGuest,
  startFestival,
  startTestServer,
  u6Of,
  valueOf,
  type TestServer,
} from '../support/test-server';
import { connectGuest, type ReceivedMessage } from '../support/ws-client';

let server: TestServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

describe('readiness when the approved asset list cannot be read', () => {
  it('production: the server starts after 1 + 3 tries, guests enter and move, the start is blocked', async () => {
    const reader = flakyCatalog(Infinity);
    server = await startTestServer({ env: PRODUCTION_ENV, readCatalog: reader });
    expect(reader.calls).toBe(4);
    expect(server.readinessWaits).toEqual([1_000, 1_000, 1_000]);
    expect(u6Of(server).readiness).toMatchObject({ catalogReadFailed: true, startAllowed: false });
    expect(server.logger.find('festival.readiness')[0]?.obj).toMatchObject({
      catalogReadFailed: true,
    });

    const a = await registerGuest(server, '수아');
    const b = await registerGuest(server, '민준');
    const ca = await connectGuest(server, a.cookie);
    const cb = await connectGuest(server, b.cookie);
    ca.send({ type: 'presenceMove', payload: { x: 560, y: 500 } });
    await cb.waitFor(
      (m: ReceivedMessage) => m.type === 'presenceMoved' && m.payload?.guestId === a.guestId,
    );

    const { cookie } = await adminCookie(server);
    expect(errorCodeOf(await startFestival(server, cookie))).toBe('FESTIVAL_NOT_READY');
    const status = valueOf<{ readiness: { catalogReadFailed: boolean } }>(
      await festivalStatus(server, cookie),
    );
    expect(status.readiness.catalogReadFailed).toBe(true);
    await Promise.all([ca.close(), cb.close()]);
  });

  it('preview: a failed read changes nothing for the start', async () => {
    server = await startTestServer({ env: PREVIEW_ENV, readCatalog: flakyCatalog(Infinity) });
    const { cookie } = await adminCookie(server);
    expect((await startFestival(server, cookie)).status).toBe(200);
  });

  it('a read that works on the second try is used', async () => {
    server = await startTestServer({ env: PRODUCTION_ENV, readCatalog: flakyCatalog(1) });
    expect(server.readinessWaits).toEqual([1_000]);
    const { cookie } = await adminCookie(server);
    expect((await startFestival(server, cookie)).status).toBe(200);
  });
});
