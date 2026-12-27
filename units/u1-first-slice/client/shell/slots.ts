/**
 * C4 slot registry. Feature Units register pieces at composition time; the shell
 * renders whatever is registered and stays whole when nothing is.
 */
import { err, ok, type Mode, type Result } from '@contracts/common';
import type {
  ActionDockButtonRegistration,
  ActionDockButtonUpdate,
  GardenLayerRegistration,
  GuestAppSlots,
  GuestSession,
  ModeScreenRegistration,
  RealtimeSubscriptionRegistration,
  SheetParams,
  SheetRegistration,
  StatusChipState,
  TopButtonRegistration,
} from '@contracts/guest-app-slots';
import type { GardenRoom } from '@contracts/garden-rooms';
import { approvedAssetUrl, readBootFromDocument, type BootAsset } from '../boot';

/** The sheet the shell shows now, with the params a piece passed (C4 openSheet). */
export interface OpenSheetState {
  readonly id: string;
  readonly params?: SheetParams;
}

export interface SlotsSnapshot {
  readonly room: GardenRoom;
  readonly actionDockButtons: readonly ActionDockButtonRegistration[];
  readonly sheets: readonly SheetRegistration[];
  readonly topButtons: readonly TopButtonRegistration[];
  readonly modeScreens: readonly ModeScreenRegistration[];
  readonly statusChip: StatusChipState;
  readonly gardenLayers: readonly GardenLayerRegistration[];
  readonly realtimeSubscriptions: readonly RealtimeSubscriptionRegistration[];
  /** Changes pieces made to their dock buttons, by button id. */
  readonly dockButtonUpdates: Readonly<Record<string, ActionDockButtonUpdate>>;
  readonly openSheet: OpenSheetState | null;
}

export interface SlotRegistry extends GuestAppSlots {
  getSnapshot(): SlotsSnapshot;
  subscribe(listener: () => void): () => void;
  /** U1 shell: the open sheet was closed. */
  closeSheet(): void;
  /** U1 garden screen: the guest entered, the connection came up or dropped. */
  setSession(session: GuestSession): void;
  setRoom(room: GardenRoom): void;
}

export interface SlotRegistryOptions {
  /**
   * Approved assets for assetUrl. Left out, they are read from the page's boot data
   * the first time a piece asks (the boot script is in the page before the app runs).
   */
  readonly assets?: readonly BootAsset[];
}

export function createSlotRegistry(options: SlotRegistryOptions = {}): SlotRegistry {
  let snapshot: SlotsSnapshot = {
    room: 'garden',
    actionDockButtons: [],
    sheets: [],
    topButtons: [],
    modeScreens: [],
    statusChip: 'connected',
    gardenLayers: [],
    realtimeSubscriptions: [],
    dockButtonUpdates: {},
    openSheet: null,
  };
  let session: GuestSession = { guestId: null, connected: false };
  let assets = options.assets;
  const listeners = new Set<() => void>();
  const sessionListeners = new Set<(session: GuestSession) => void>();
  const update = (next: Partial<SlotsSnapshot>) => {
    snapshot = { ...snapshot, ...next };
    for (const listener of listeners) listener();
  };
  const byOrder = <T extends { order: number }>(list: T[]) =>
    list.sort((a, b) => a.order - b.order);
  const approvedAssets = (): readonly BootAsset[] =>
    (assets ??= typeof document === 'undefined' ? [] : readBootFromDocument(document).assets);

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
    registerGardenLayer(registration) {
      const next = addUnique(snapshot.gardenLayers, registration, (r) => r.id, 'garden layer');
      if (!next.ok) return next;
      update({ gardenLayers: next.value });
      return ok(undefined);
    },
    registerRealtimeSubscription(registration) {
      const next = addUnique(
        snapshot.realtimeSubscriptions,
        registration,
        (r) => r.id,
        'realtime subscription',
      );
      if (!next.ok) return next;
      update({ realtimeSubscriptions: next.value });
      return ok(undefined);
    },
    openSheet(id, params) {
      if (!snapshot.sheets.some((s) => s.id === id)) return err('NOT_FOUND', `sheet ${id}`);
      update({ openSheet: params === undefined ? { id } : { id, params } });
      return ok(undefined);
    },
    closeSheet() {
      if (snapshot.openSheet) update({ openSheet: null });
    },
    updateActionDockButton(id, change) {
      if (!snapshot.actionDockButtons.some((b) => b.id === id))
        return err('NOT_FOUND', `action dock button ${id}`);
      const merged = { ...snapshot.dockButtonUpdates[id], ...change };
      update({ dockButtonUpdates: { ...snapshot.dockButtonUpdates, [id]: merged } });
      return ok(undefined);
    },
    setRoom(room) {
      if (snapshot.room !== room) update({ room, openSheet: null });
    },
    getSession: () => session,
    subscribeSession(listener) {
      sessionListeners.add(listener);
      return () => sessionListeners.delete(listener);
    },
    setSession(next) {
      if (next.guestId === session.guestId && next.connected === session.connected) return;
      session = { guestId: next.guestId, connected: next.connected };
      for (const listener of sessionListeners) listener(session);
    },
    assetUrl: (id, file) => approvedAssetUrl(approvedAssets(), id, file),
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
