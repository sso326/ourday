/**
 * U1's two C7 deletion steps (functional-spec W6, BR6.1-BR6.4).
 * U3 runs them in order; until U3 exists the composition root registers them.
 * Both are safe to re-run: anything already done counts as removed 0.
 */
import { err, ok, type Result } from '@contracts/common';
import { DELETION_STEP_ORDER, type DeletionStep } from '@contracts/guest-deletion';
import type { Clock } from '../clock';
import type { Database } from '../db/database';
import { errorFields, type ServerLogger } from '../logger';
import { createCredentialRepository } from './credential-repository';
import { guestQueries } from './guest-repository';
import { createThrottleRepository } from './throttle-repository';

/** What the steps need from the realtime side (U1-internal; C3 disconnectGuest plus "all guests"). */
export interface GuestDisconnector {
  disconnectGuest(guestId: string, reason: 'CREDENTIAL_REVOKED'): Result<{ closed: number }>;
  disconnectAllGuests(reason: 'CREDENTIAL_REVOKED'): Result<{ closed: number }>;
}

export interface DeletionStepDeps {
  readonly db: Database;
  readonly clock: Clock;
  readonly channel: GuestDisconnector;
  readonly logger: ServerLogger;
}

async function step(
  id: string,
  logger: ServerLogger,
  run: () => Promise<number>,
): Promise<Result<{ removed: number }>> {
  try {
    return ok({ removed: await run() });
  } catch (error) {
    logger.error(
      { event: 'deletion.step_failed', step: id, ...errorFields(error) },
      'deletion step failed',
    );
    return err('STEP_FAILED', `deletion step ${id} failed`, true);
  }
}

function disconnectOrThrow(result: Result<{ closed: number }>): void {
  if (!result.ok) throw new Error(`disconnect failed: ${result.error.code}`);
}

export function createDeletionSteps(deps: DeletionStepDeps): DeletionStep[] {
  const revokeId = 'identity.revoke-access';
  const deleteId = 'identity.delete';

  const revokeAccess: DeletionStep = {
    id: revokeId,
    order: DELETION_STEP_ORDER[revokeId],
    deleteOne: (guestId) =>
      step(revokeId, deps.logger, async () => {
        const now = deps.clock.now();
        // Block first so no path can issue a new credential meanwhile (BR4.7), then revoke.
        const revoked = await deps.db.transaction(async (tx) => {
          await guestQueries(tx).markAccessBlocked(guestId, now);
          return createCredentialRepository(tx).revokeForGuest(guestId, now);
        });
        disconnectOrThrow(deps.channel.disconnectGuest(guestId, 'CREDENTIAL_REVOKED'));
        return revoked;
      }),
    deleteAll: () =>
      step(revokeId, deps.logger, async () => {
        const now = deps.clock.now();
        const revoked = await deps.db.transaction(async (tx) => {
          await guestQueries(tx).markAllAccessBlocked(now);
          return createCredentialRepository(tx).revokeAll(now);
        });
        // Guest connections only; venue connections stay (BR6.2).
        disconnectOrThrow(deps.channel.disconnectAllGuests('CREDENTIAL_REVOKED'));
        return revoked;
      }),
  };

  const deleteIdentity: DeletionStep = {
    id: deleteId,
    order: DELETION_STEP_ORDER[deleteId],
    deleteOne: (guestId) =>
      step(deleteId, deps.logger, () =>
        deps.db.transaction(async (tx) => {
          const credentials = await createCredentialRepository(tx).deleteForGuest(guestId);
          const guests = await guestQueries(tx).deleteGuest(guestId);
          return credentials + guests;
        }),
      ),
    deleteAll: () =>
      step(deleteId, deps.logger, () =>
        deps.db.transaction(async (tx) => {
          const credentialRepo = createCredentialRepository(tx);
          const credentials = await credentialRepo.deleteAll();
          const lockouts = await credentialRepo.deleteAllRecoveryLockouts();
          const throttles = await createThrottleRepository(tx).deleteAll();
          const guests = await guestQueries(tx).deleteAll();
          return credentials + lockouts + throttles + guests;
        }),
      ),
  };

  return [revokeAccess, deleteIdentity];
}
