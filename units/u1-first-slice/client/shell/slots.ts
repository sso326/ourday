/**
 * C4 slot registry. Feature Units register pieces at composition time; the shell
 * renders whatever is registered and stays whole when nothing is.
 */
import { err, ok, type Mode, type Result } from '@contracts/common';
import type {
  ActionDockButtonRegistration,
  GuestAppSlots,
  ModeScreenRegistration,
  SheetRegistration,
  StatusChipState,
  TopButtonRegistration,
} from '@contracts/guest-app-slots';

export interface SlotsSnapshot {
  readonly actionDockButtons: readonly ActionDockButtonRegistration[];
  readonly sheets: readonly SheetRegistration[];
  readonly topButtons: readonly TopButtonRegistration[];
  readonly modeScreens: readonly ModeScreenRegistration[];
  readonly statusChip: StatusChipState;
}

export interface SlotRegistry extends GuestAppSlots {
  getSnapshot(): SlotsSnapshot;
  subscribe(listener: () => void): () => void;
}

export function createSlotRegistry(): SlotRegistry {
  let snapshot: SlotsSnapshot = {
    actionDockButtons: [],
    sheets: [],
    topButtons: [],
    modeScreens: [],
    statusChip: 'connected',
  };
  const listeners = new Set<() => void>();
  const update = (next: Partial<SlotsSnapshot>) => {
    snapshot = { ...snapshot, ...next };
    for (const listener of listeners) listener();
  };
  const byOrder = <T extends { order: number }>(list: T[]) =>
    list.sort((a, b) => a.order - b.order);

  function addUnique<T>(
    list: readonly T[],
    item: T,
    key: (t: T) => string,
    what: string,
  ): Result<T[]> {
    if (list.some((existing) => key(existing) === key(item)))
      return err('DUPLICATE_ID', `${what} ${key(item)} exists`);
    return ok([...list, item]);
  }

  return {
    registerActionDockButton(registration) {
      const next = addUnique(
        snapshot.actionDockButtons,
        registration,
        (r) => r.id,
        'action dock button',
      );
      if (!next.ok) return next;
      update({ actionDockButtons: byOrder(next.value) });
      return ok(undefined);
    },
    registerSheet(registration) {
      const next = addUnique(snapshot.sheets, registration, (r) => r.id, 'sheet');
      if (!next.ok) return next;
      update({ sheets: next.value });
      return ok(undefined);
    },
    registerTopButton(registration) {
      const next = addUnique(snapshot.topButtons, registration, (r) => r.id, 'top button');
      if (!next.ok) return next;
      update({ topButtons: byOrder(next.value) });
      return ok(undefined);
    },
    registerModeScreen(registration) {
      const next = addUnique(
        snapshot.modeScreens,
        registration,
        (r: ModeScreenRegistration) => r.mode as Mode,
        'mode screen',
      );
      if (!next.ok) return next;
      update({ modeScreens: next.value });
      return ok(undefined);
    },
    setStatusChip(state) {
      if (state !== snapshot.statusChip) update({ statusChip: state });
    },
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
