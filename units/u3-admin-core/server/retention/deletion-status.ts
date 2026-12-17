/**
 * C7 GuestDeletionStatusReader over U3's deletion records (U7 functional design review R-02,
 * BR4.4, BR4.8). Gives other Units the latest scope-all run without its admin id or any guest
 * id (BR5.2). It checks no admin: callers sit behind C6 requireAdmin (see the contract).
 */
import { guard, ok } from '@contracts/common';
import type { GuestDeletionRunView, GuestDeletionStatusReader } from '@contracts/guest-deletion';
import type { Queryable } from '../db/queryable';
import {
  createDeletionRecordRepository,
  type DeletionRecordRow,
} from './deletion-record-repository';

function toRunView(row: DeletionRecordRow): GuestDeletionRunView {
  return {
    deletionId: row.deletionId,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
    stepsDone: [...row.stepsDone],
    stepsSkipped: [...row.stepsSkipped],
    failedStep: row.failedStep,
    overSevenDays: row.overSevenDays,
  };
}

export function createDeletionStatusReader(db: Queryable): GuestDeletionStatusReader {
  const records = createDeletionRecordRepository(db);
  return {
    latestAllDeletion: () =>
      guard('latestAllDeletion', async () => {
        const latest = await records.findLatest('all');
        return ok(latest ? toRunView(latest) : null);
      }),
  };
}
