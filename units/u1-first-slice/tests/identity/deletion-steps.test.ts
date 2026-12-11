import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { err, ok, type Result } from '@contracts/common';
import type { DeletionStep } from '@contracts/guest-deletion';
import { createDeletionSteps, type GuestDisconnector } from '../../server/identity/deletion-steps';
import { silentLogger } from '../../server/logger';
import { identityFixture, request, type IdentityFixture } from './fixtures';

class FakeChannel implements GuestDisconnector {
  calls: string[] = [];
  fail = false;
  disconnectGuest(guestId: string): Result<{ closed: number }> {
    this.calls.push(`one:${guestId}`);
    return this.fail ? err('INTERNAL', 'down', true) : ok({ closed: 1 });
  }
  disconnectAllGuests(): Result<{ closed: number }> {
    this.calls.push('all');
    return ok({ closed: 2 });
  }
}

describe('C7 deletion steps (BR6.1-BR6.4)', () => {
  let f: IdentityFixture;
  let channel: FakeChannel;
  let revoke: DeletionStep;
  let remove: DeletionStep;
  let guestId: string;

  beforeEach(async () => {
    f = await identityFixture();
    channel = new FakeChannel();
    [revoke, remove] = createDeletionSteps({
      db: f.db,
      clock: f.clock,
      channel,
      logger: silentLogger,
    }) as [DeletionStep, DeletionStep];
    const outcome = await f.service.register(request('민지'));
    if (!outcome.ok) throw new Error(outcome.error.code);
    guestId = outcome.guest.guestId;
    await f.service.register(request('하늘'));
  });
  afterEach(async () => {
    await f.db.close();
  });

  it('revoke-access blocks, revokes and disconnects; re-running removes 0', async () => {
    expect(await revoke.deleteOne(guestId)).toEqual(ok({ removed: 1 }));
    expect(channel.calls).toEqual([`one:${guestId}`]);
    const row = await f.db.query<{ access_blocked_at: Date | null }>(
      'SELECT access_blocked_at FROM guest WHERE guest_id = $1',
      [guestId],
    );
    expect(row.rows[0]?.access_blocked_at).not.toBeNull();
    expect(await revoke.deleteOne(guestId)).toEqual(ok({ removed: 0 }));
  });

  it('revoke-access for an unknown guest succeeds with removed 0', async () => {
    expect(await revoke.deleteOne('no-such-guest')).toEqual(ok({ removed: 0 }));
  });

  it('reports STEP_FAILED (retryable) when connections cannot be closed', async () => {
    channel.fail = true;
    expect(await revoke.deleteOne(guestId)).toMatchObject({
      ok: false,
      error: { code: 'STEP_FAILED', retryable: true },
    });
  });

  it('delete removes the credential and the guest, freeing the nickname', async () => {
    await revoke.deleteOne(guestId);
    expect(await remove.deleteOne(guestId)).toEqual(ok({ removed: 2 }));
    expect(await remove.deleteOne(guestId)).toEqual(ok({ removed: 0 }));
    expect(await f.service.register(request('민지'))).toMatchObject({ ok: true });
  });

  it('deleteAll revokes every credential and disconnects all guests, then clears the four tables', async () => {
    expect(await revoke.deleteAll()).toEqual(ok({ removed: 2 }));
    expect(channel.calls).toEqual(['all']);
    await f.db.query(`INSERT INTO recovery_lockout (lock_key, failed_count) VALUES ('k', 1)`);
    // 2 guests + 2 credentials + 1 lockout + 1 throttle row.
    expect(await remove.deleteAll()).toEqual(ok({ removed: 6 }));
    expect(await remove.deleteAll()).toEqual(ok({ removed: 0 }));
  });

  it('reports STEP_FAILED when the database is gone', async () => {
    await f.db.close();
    expect(await remove.deleteAll()).toMatchObject({ ok: false, error: { code: 'STEP_FAILED' } });
    f = await identityFixture();
  });
});
