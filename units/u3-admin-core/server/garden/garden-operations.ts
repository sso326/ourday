/**
 * GardenOperations: C2 garden state reader and writer (BR2.1-BR2.8, BR3.1-BR3.4).
 *
 * The server keeps the settings row in memory (one machine, BR2.7) and serves
 * reads from it. Every change runs one at a time in this process and, inside a
 * transaction, locks the row (SELECT ... FOR UPDATE), decides with the pure
 * rules in domain/mode-transition.ts, and saves with version + 1 (BR2.6). After
 * a real change it updates memory and sends gardenStateChanged on C3 (BR2.5).
 * A failed send is logged and the change stays. A Festival end within a minute
 * of the start is a start cancel (BR2.3): saved and sent the same way, and
 * logged as `garden.mode_undone` with `via: 'end'`.
 */
import type { GardenChannelApi } from '@contracts/garden-realtime';
import type {
  GardenState,
  GardenStateReader,
  GardenStateWriter,
  WeddingInfo,
} from '@contracts/garden-state';
import { err, guard, ok, type AdminId, type Mode, type Result } from '@contracts/common';
import {
  decideModeChange,
  decidePhotoUploads,
  decideUndo,
  type ModeDecision,
  type ModeSettings,
} from '../../domain/mode-transition';
import type { Clock } from '../clock';
import type { Database } from '../db/queryable';
import { errorFields, silentLogger, type ServerLogger } from '../logger';
import { createSerialQueue } from '../serial-queue';
import {
  createGardenSettingsRepository,
  type GardenSettingsRow,
} from './garden-settings-repository';

export interface GardenOperations extends GardenStateReader, GardenStateWriter {
  /** The state the server holds now, without a store round trip (admin summary). */
  currentState(): GardenState;
}

export interface GardenOperationsDeps {
  readonly db: Database;
  readonly clock: Clock;
  readonly weddingInfo: WeddingInfo;
  /** C3 publish, owned by U1. */
  readonly channel: Pick<GardenChannelApi, 'publish'>;
  readonly logger?: ServerLogger;
}

const iso = (value: Date | null) => (value === null ? null : value.toISOString());

export function toGardenState(row: GardenSettingsRow, weddingInfo: WeddingInfo): GardenState {
  // undoSnapshot and modeChangedBy stay inside U3 (BR3.2).
  return {
    mode: row.mode,
    photoUploadsOpen: row.photoUploadsOpen,
    modeChangedAt: row.modeChangedAt.toISOString(),
    undoableUntil: iso(row.undoableUntil),
    festivalEndedAt: iso(row.festivalEndedAt),
    weddingInfo,
  };
}

type ChangeKind = 'mode' | 'undo' | 'photo';

/**
 * Loads the settings row, making it with the BR2.7 defaults when missing.
 * Throws when the store cannot be reached: the server must not start then.
 */
export async function createGardenOperations(
  deps: GardenOperationsDeps,
): Promise<GardenOperations> {
  const { db, clock, weddingInfo, channel } = deps;
  const logger = deps.logger ?? silentLogger;
  const queue = createSerialQueue();
  let current = await createGardenSettingsRepository(db).ensure(clock.now());

  /** Keeps the newest row seen (a lower version never replaces a higher one). */
  const remember = (row: GardenSettingsRow) => {
    if (row.version >= current.version) current = row;
  };

  function broadcast(row: GardenSettingsRow): void {
    try {
      const sent = channel.publish('gardenStateChanged', {
        mode: row.mode,
        photoUploadsOpen: row.photoUploadsOpen,
        modeChangedAt: row.modeChangedAt.toISOString(),
        undoableUntil: iso(row.undoableUntil),
        festivalEndedAt: iso(row.festivalEndedAt),
      });
      if (!sent.ok) {
        logger.error(
          { event: 'garden.state_broadcast_failed', code: sent.error.code, version: row.version },
          'gardenStateChanged was not sent',
        );
      }
    } catch (error) {
      logger.error(
        {
          event: 'garden.state_broadcast_failed',
          code: 'THROWN',
          version: row.version,
          ...errorFields(error),
        },
        'gardenStateChanged was not sent',
      );
    }
  }

  function logChange(
    kind: ChangeKind,
    adminId: AdminId,
    before: GardenSettingsRow,
    after: GardenSettingsRow,
    cancelledStart: boolean,
  ) {
    if (kind === 'photo') {
      logger.info(
        { event: 'garden.photo_uploads_changed', adminId, open: after.photoUploadsOpen },
        'photo uploads switched',
      );
      return;
    }
    // A Festival end inside the start's undo minute is a start cancel (BR2.3):
    // it is logged as an undo that came in through "end".
    const undone = kind === 'undo' || cancelledStart;
    logger.info(
      {
        event: undone ? 'garden.mode_undone' : 'garden.mode_changed',
        adminId,
        from: before.mode,
        to: after.mode,
        ...(undone ? { via: kind === 'undo' ? 'undo' : 'end' } : {}),
      },
      undone ? 'garden mode change undone' : 'garden mode changed',
    );
  }

  function change(
    context: string,
    kind: ChangeKind,
    adminId: AdminId,
    decide: (settings: ModeSettings, now: Date) => ModeDecision,
  ): Promise<Result<GardenState>> {
    if (typeof adminId !== 'string' || adminId.length === 0) {
      return Promise.resolve(err('NOT_ADMIN', 'adminId is required'));
    }
    return queue.run(() =>
      guard(context, async () => {
        const now = clock.now();
        const outcome = await db.transaction(async (tx) => {
          const repo = createGardenSettingsRepository(tx);
          const locked = await repo.lockForUpdate();
          if (!locked) throw new Error('garden settings row missing');
          const decision = decide(locked, now);
          if (decision.kind !== 'changed') return { decision, before: locked, after: locked };
          return {
            decision,
            before: locked,
            after: await repo.save(decision.next, locked.version),
          };
        });
        remember(outcome.after);
        const { decision } = outcome;
        if (decision.kind === 'rejected')
          return err(decision.code, `garden change refused: ${decision.code}`);
        if (decision.kind === 'changed') {
          logChange(kind, adminId, outcome.before, outcome.after, decision.cancelledStart === true);
          broadcast(outcome.after);
        }
        return ok(toGardenState(outcome.after, weddingInfo));
      }),
    );
  }

  return {
    currentState: () => toGardenState(current, weddingInfo),

    getGardenState: () =>
      guard('getGardenState', async () => ok(toGardenState(current, weddingInfo))),

    changeMode: (adminId, to: Mode) =>
      change('changeMode', 'mode', adminId, (settings, now) =>
        decideModeChange(settings, to, now, adminId, weddingInfo.weddingDate),
      ),

    undoModeChange: (adminId) =>
      change('undoModeChange', 'undo', adminId, (settings, now) =>
        decideUndo(settings, now, adminId),
      ),

    setPhotoUploadsOpen: (adminId, open) =>
      change('setPhotoUploadsOpen', 'photo', adminId, (settings) =>
        decidePhotoUploads(settings, open),
      ),

    updateWeddingInfo: async (adminId) => {
      if (typeof adminId !== 'string' || adminId.length === 0)
        return err('NOT_ADMIN', 'adminId is required');
      // BR3.4: R1 reads wedding info from configuration only.
      return err('NOT_SUPPORTED', 'wedding info comes from server configuration in R1');
    },
  };
}
