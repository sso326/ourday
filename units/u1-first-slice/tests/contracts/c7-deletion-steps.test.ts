// C7 contract: U1's two deletion steps (order 10 and 90), one guest and all
// guests, and re-running gives removed 0.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DeletionStep } from '@contracts/guest-deletion';
import { registerGuest, startTestServer, type TestServer } from '../support/test-server';

function guestIdOf(json: unknown): string {
  return (json as { guest: { guestId: string } }).guest.guestId;
}

function stepById(server: TestServer, id: string): DeletionStep {
  const step = server.module.deletionSteps.find((s) => s.id === id);
  if (!step) throw new Error(`step ${id} not exported`);
  return step;
}

describe('C7 U1 deletion steps', () => {
  let server: TestServer;

  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
  });

  it('exports identity.revoke-access at order 10 and identity.delete at order 90', () => {
    const steps = server.module.deletionSteps.map((s) => [s.id, s.order]);
    expect(steps).toEqual([
      ['identity.revoke-access', 10],
      ['identity.delete', 90],
    ]);
  });

  it('deleteOne revokes access, then deletes the guest; re-running removes 0', async () => {
    const a = await registerGuest(server, { nickname: '민지' });
    const b = await registerGuest(server, { nickname: '하늘' });
    const guestA = guestIdOf(a.json);

    const revoke = stepById(server, 'identity.revoke-access');
    const remove = stepById(server, 'identity.delete');

    expect(await revoke.deleteOne(guestA)).toEqual({ ok: true, value: { removed: 1 } });
    expect(
      await server.module.identity.getGuestFromRequest({ headers: { cookie: a.cookie ?? '' } }),
    ).toMatchObject({
      ok: false,
      error: { code: 'CREDENTIAL_REVOKED' },
    });
    expect(await revoke.deleteOne(guestA)).toEqual({ ok: true, value: { removed: 0 } });

    const deleted = await remove.deleteOne(guestA);
    expect(deleted.ok && deleted.value.removed).toBe(2);
    expect(await server.module.identity.getGuest(guestA)).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
    expect(await remove.deleteOne(guestA)).toEqual({ ok: true, value: { removed: 0 } });

    // The other guest is untouched.
    expect(
      await server.module.identity.getGuestFromRequest({ headers: { cookie: b.cookie ?? '' } }),
    ).toMatchObject({
      ok: true,
    });
  });

  it('deleteAll revokes every credential, then clears all four tables; re-running removes 0', async () => {
    const a = await registerGuest(server, { nickname: '민지' });
    await registerGuest(server, { nickname: '하늘' });

    const revoke = stepById(server, 'identity.revoke-access');
    const remove = stepById(server, 'identity.delete');

    expect(await revoke.deleteAll()).toEqual({ ok: true, value: { removed: 2 } });
    expect(
      await server.module.identity.getGuestFromRequest({ headers: { cookie: a.cookie ?? '' } }),
    ).toMatchObject({
      ok: false,
      error: { code: 'CREDENTIAL_REVOKED' },
    });
    expect(await revoke.deleteAll()).toEqual({ ok: true, value: { removed: 0 } });

    const cleared = await remove.deleteAll();
    // 2 guests + 2 credentials + 1 registration throttle row.
    expect(cleared).toEqual({ ok: true, value: { removed: 5 } });
    for (const table of [
      'guest',
      'guest_credential',
      'recovery_lockout',
      'registration_throttle',
    ]) {
      const count = await server.db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`);
      expect(count.rows[0]?.n, table).toBe(0);
    }
    expect(await remove.deleteAll()).toEqual({ ok: true, value: { removed: 0 } });
  });
});
