/**
 * Server-wide processing slots (BR2.7, infrastructure design [Q1]): at most two photos
 * are read, processed and stored at once, at most two more wait, and a waiter gives
 * up after 10 seconds. A request that finds the waiting places full, or waits too
 * long, is UPLOAD_BUSY and its file is never read. This keeps the garden's realtime
 * movement going while photos come in (team.md realtime test).
 *
 * A slot is handed straight to the next waiter when released, so a newcomer never
 * overtakes someone already waiting.
 */
import { PROCESSING_SLOTS, SLOT_WAIT_MS, SLOT_WAITERS } from '../../domain/photo-limits';

export interface SlotLease {
  /** Gives the slot back; calling it again does nothing. */
  release(): void;
  /** How long this request waited for its slot. */
  readonly waitedMs: number;
}

export type SlotAnswer =
  | { readonly ok: true; readonly lease: SlotLease }
  | { readonly ok: false; readonly waitedMs: number };

export interface ProcessingSlots {
  acquire(): Promise<SlotAnswer>;
  inUse(): number;
  waiting(): number;
}

/** Schedules `fn` after `ms`; answers a cancel function. */
export type Schedule = (fn: () => void, ms: number) => () => void;

export const realSchedule: Schedule = (fn, ms) => {
  const timer = setTimeout(fn, ms);
  timer.unref?.();
  return () => clearTimeout(timer);
};

interface Waiter {
  readonly since: number;
  readonly resolve: (answer: SlotAnswer) => void;
  cancel: () => void;
}

export function createProcessingSlots(deps: {
  readonly monotonicMs: () => number;
  readonly schedule?: Schedule;
  readonly slots?: number;
  readonly waiters?: number;
  readonly waitMs?: number;
}): ProcessingSlots {
  const schedule = deps.schedule ?? realSchedule;
  const slots = deps.slots ?? PROCESSING_SLOTS;
  const maxWaiters = deps.waiters ?? SLOT_WAITERS;
  const waitMs = deps.waitMs ?? SLOT_WAIT_MS;
  let inUse = 0;
  const queue: Waiter[] = [];

  function lease(waitedMs: number): SlotLease {
    let released = false;
    return {
      waitedMs,
      release() {
        if (released) return;
        released = true;
        const next = queue.shift();
        if (next) {
          // The slot passes to the next waiter; inUse stays the same.
          next.cancel();
          next.resolve({ ok: true, lease: lease(deps.monotonicMs() - next.since) });
        } else {
          inUse -= 1;
        }
      },
    };
  }

  return {
    async acquire() {
      if (inUse < slots) {
        inUse += 1;
        return { ok: true, lease: lease(0) };
      }
      if (queue.length >= maxWaiters) return { ok: false, waitedMs: 0 };
      return new Promise<SlotAnswer>((resolve) => {
        const waiter: Waiter = { since: deps.monotonicMs(), resolve, cancel: () => undefined };
        waiter.cancel = schedule(() => {
          const at = queue.indexOf(waiter);
          if (at === -1) return;
          queue.splice(at, 1);
          resolve({ ok: false, waitedMs: deps.monotonicMs() - waiter.since });
        }, waitMs);
        queue.push(waiter);
      });
    },
    inUse: () => inUse,
    waiting: () => queue.length,
  };
}
