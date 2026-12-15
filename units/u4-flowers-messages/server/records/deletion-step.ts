/**
 * C7 deletion step `records.flowers-messages` (order 40, BR6.1, BR6.2).
 * - deleteOne removes the guest's message, flower and write times. The database
 *   goes first; memory changes only after it succeeded. No realtime message is sent:
 *   open screens drop the flower on their next catch-up ([Q2] B).
 * - Running it again answers removed 0 (idempotent).
 * - deleteAll runs at the end of retention, when the garden is Memory Garden and
 *   takes no new flowers, so it needs no queue.
 * - With no store (the flower feature is off, BR1.6) both delete in the database
 *   only, so a guest's deletion request never stops because the flowers are off.
 */
import { DELETION_STEP_ORDER, type DeletionStep } from '@contracts/guest-deletion';
import { guard } from '@contracts/common';
import type { FlowerRepository } from './flower-repository';
import type { FlowerStore } from './flower-store';
import { flowerKey, guestKey, type KeyedQueue } from './keyed-queue';

export const DELETION_STEP_ID = 'records.flowers-messages';

export function createDeletionStep(deps: {
  /** null while the flower feature is off (BR1.6). */
  readonly store: FlowerStore | null;
  readonly repo: FlowerRepository;
  readonly queue: KeyedQueue;
}): DeletionStep {
  const { store, repo, queue } = deps;
  return {
    id: DELETION_STEP_ID,
    order: DELETION_STEP_ORDER[DELETION_STEP_ID],
    deleteOne: (guestId) =>
      guard('flowers.deleteOne', () =>
        queue.run(guestKey(guestId), async () => {
          if (store === null) return repo.deleteByGuest(guestId);
          const flower = store.flowerOfGuest(guestId);
          const run = async () => {
            const removed = await repo.deleteByGuest(guestId);
            if (removed.ok) store.removeGuest(guestId);
            return removed;
          };
          return flower ? queue.run(flowerKey(flower.flowerId), run) : run();
        }),
      ),
    deleteAll: () =>
      guard('flowers.deleteAll', async () => {
        const removed = await repo.deleteAll();
        if (removed.ok) store?.clear();
        return removed;
      }),
  };
}
