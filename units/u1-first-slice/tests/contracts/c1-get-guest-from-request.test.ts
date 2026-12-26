// C1 contract: getGuestFromRequest returns one of four results and never throws.
// Written before the U1 implementation (team.md Testing Posture, custom ordering).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ok } from '@contracts/common';
import type { Database } from '../../server/db/database';
import { createU1ServerModule } from '../../server/u1-server-module';
import { loadTestCatalog } from '../support/test-catalog';
import {
  registerGuest,
  startTestServer,
  TEST_GARDEN_STATE,
  TEST_IP_HASH_SECRET,
  TEST_ORIGIN,
  TEST_RECOVERY_HASH_SECRET,
  type TestServer,
} from '../support/test-server';

function guestIdOf(json: unknown): string {
  return (json as { guest: { guestId: string } }).guest.guestId;
}

describe('C1 getGuestFromRequest', () => {
  let server: TestServer;

  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  it('returns the guest profile for a valid browser credential cookie', async () => {
    const registered = await registerGuest(server, { nickname: '민지' });
    expect(registered.status).toBe(201);
    expect(registered.cookie).not.toBeNull();

    const result = await server.module.identity.getGuestFromRequest({
      headers: { cookie: `theme=light; ${registered.cookie}` },
    });

    expect(result).toMatchObject({ ok: true, value: { nickname: '민지' } });
    if (result.ok) expect(result.value.guestId).toBe(guestIdOf(registered.json));
  });

  it('returns NO_CREDENTIAL without a cookie or with an unknown secret', async () => {
    const none = await server.module.identity.getGuestFromRequest({ headers: {} });
    const unknown = await server.module.identity.getGuestFromRequest({
      headers: { cookie: 'ourday_guest=not-a-real-secret-value' },
    });
    const otherCookieOnly = await server.module.identity.getGuestFromRequest({
      headers: { cookie: 'session=abc' },
    });

    for (const result of [none, unknown, otherCookieOnly]) {
      expect(result).toMatchObject({
        ok: false,
        error: { code: 'NO_CREDENTIAL', retryable: false },
      });
    }
  });

  it('returns CREDENTIAL_REVOKED after the guest credentials are revoked', async () => {
    const registered = await registerGuest(server, { nickname: '하늘' });
    const revoke = await server.module.identity.revokeCredentials(guestIdOf(registered.json));
    expect(revoke).toEqual(ok({ revoked: 1 }));

    const result = await server.module.identity.getGuestFromRequest({
      headers: { cookie: registered.cookie ?? '' },
    });

    expect(result).toMatchObject({ ok: false, error: { code: 'CREDENTIAL_REVOKED' } });
  });

  it('returns CREDENTIAL_EXPIRED after the retention end (2028-02-27T15:00:00Z)', async () => {
    const registered = await registerGuest(server, { nickname: '바다' });
    server.clock.setWall('2028-02-27T15:00:01.000Z');

    const result = await server.module.identity.getGuestFromRequest({
      headers: { cookie: registered.cookie ?? '' },
    });

    expect(result).toMatchObject({ ok: false, error: { code: 'CREDENTIAL_EXPIRED' } });
  });

  it('never throws: a failing database becomes INTERNAL (retryable)', async () => {
    const broken: Database = {
      query: async () => {
        throw new Error('database unavailable');
      },
      transaction: async () => {
        throw new Error('database unavailable');
      },
      close: async () => undefined,
    };
    const module = createU1ServerModule({
      db: broken,
      catalog: loadTestCatalog(),
      gardenState: { getGardenState: async () => ok(TEST_GARDEN_STATE) },
      weddingInfo: TEST_GARDEN_STATE.weddingInfo,
      allowedOrigins: [TEST_ORIGIN],
      clientIpHashSecret: TEST_IP_HASH_SECRET,
      recoveryHashSecret: TEST_RECOVERY_HASH_SECRET,
      pageTemplate: '<html lang="ko"><body><!--ourday-boot--></body></html>',
      sweepIntervalMs: null,
    });
    try {
      const result = await module.identity.getGuestFromRequest({
        headers: { cookie: 'ourday_guest=some-secret-value' },
      });
      expect(result).toMatchObject({ ok: false, error: { code: 'INTERNAL', retryable: true } });
    } finally {
      module.close();
    }
  });
});
