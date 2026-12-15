/**
 * One-at-a-time work per key (infrastructure design "같은 메시지의 차례", BR3.3).
 * The server is one machine, so running same-key work in order here, plus the
 * unique indexes and the conditional update behind it, gives "as if one after
 * the other". Same shape as U3's serial queue; kept in U4 (no cross-Unit import).
 *
 * Keys U4 uses:
 *   guest:<guestId>   plant, message write (the write-limit check and record), delete one
 *   flower:<flowerId> message write, hide, show, delete one
 * A task that needs both takes the guest key first, then the flower key, so two
 * tasks never wait on each other in opposite order.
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
export const flowerKey = (flowerId: string) => `flower:${flowerId}`;
