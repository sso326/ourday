/**
 * In-process ordering. The server is one machine (infrastructure-specification),
 * so running same-subject work one at a time here, plus the database lock or
 * unique index behind it, gives "as if one after the other" (BR2.6, BR4.7).
 */

export interface SerialQueue {
  /** Runs `task` after every task queued before it has settled. */
  run<T>(task: () => Promise<T>): Promise<T>;
}

export function createSerialQueue(): SerialQueue {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    run<T>(task: () => Promise<T>): Promise<T> {
      const result = tail.then(task, task);
      tail = result.catch(() => undefined);
      return result;
    },
  };
}

export interface KeyedSerialQueue {
  /** Like SerialQueue.run, one queue per key; idle keys are forgotten. */
  run<T>(key: string, task: () => Promise<T>): Promise<T>;
}

export function createKeyedSerialQueue(): KeyedSerialQueue {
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
