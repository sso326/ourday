/**
 * One-at-a-time work per key (BR2.5, BR6.1). The server is one machine, so running
 * same-key work in order here, plus the unique (guest_id, upload_key) constraint
 * behind it, gives "as if one after the other". Same shape as U4's queue; kept in U5
 * (no cross-Unit import).
 *
 * Key U5 uses: guest:<guestId> for a guest's uploads and the guest's deletion step,
 * so a deletion waits for an upload in progress and an upload that comes after a
 * deletion finds the guest gone.
 */
export interface KeyedQueue {
  /** Runs `task` after every task queued before it under the same key has settled. */
  run<T>(key: string, task: () => Promise<T>): Promise<T>;
}

export function createKeyedQueue(): KeyedQueue {
  const tails = new Map<string, Promise<unknown>>();
  return {
    run<T>(key: string, task: () => Promise<T>): Promise<T> {
      const previous = tails.get(key) ?? Promise.resolve();
      const result = previous.then(task, task);
      const settled = result.catch(() => undefined);
      tails.set(key, settled);
      void settled.then(() => {
        if (tails.get(key) === settled) tails.delete(key);
      });
      return result;
    },
  };
}

export const guestKey = (guestId: string) => `guest:${guestId}`;
