/**
 * A recording stand-in for U1's C4 slot registry (GuestAppSlots), built from the
 * contract only (unit-test-instructions "흉내 내기 기준"). Screen tests read what U5
 * registered and open or close its sheet the way the U1 shell does.
 */
import { err, ok, type Result } from '@contracts/common';
import type {
  ActionDockButtonRegistration,
  ActionDockButtonUpdate,
  GuestAppSlots,
  GuestSession,
  RealtimeSubscriptionRegistration,
  SheetParams,
  SheetRegistration,
} from '@contracts/guest-app-slots';

export const APPROVED_ASSETS: Readonly<Record<string, string>> = {
  'UI-001': '/assets/ui/icons/',
};

export interface FakeSlots extends GuestAppSlots {
  readonly dockButtons: ActionDockButtonRegistration[];
  readonly sheets: SheetRegistration[];
  readonly subscriptions: RealtimeSubscriptionRegistration[];
  readonly assetCalls: Array<{ id: string; file?: string }>;
  openedSheet: { id: string; params?: SheetParams } | null;
  closeSheet(): void;
  readonly version: number;
  onChange(listener: () => void): () => void;
}

export function createFakeSlots(
  options: { approved?: Readonly<Record<string, string>>; session?: GuestSession } = {},
): FakeSlots {
  const approved = options.approved ?? APPROVED_ASSETS;
  const session: GuestSession = options.session ?? { guestId: 'guest-me', connected: true };
  const dockButtons: ActionDockButtonRegistration[] = [];
  const sheets: SheetRegistration[] = [];
  const subscriptions: RealtimeSubscriptionRegistration[] = [];
  const dockUpdates = new Map<string, ActionDockButtonUpdate>();
  const assetCalls: Array<{ id: string; file?: string }> = [];
  const changeListeners = new Set<() => void>();
  let version = 0;
  const changed = () => {
    version += 1;
    for (const listener of [...changeListeners]) listener();
  };
  const unique = <T extends { id: string }>(list: T[], item: T): Result<void> => {
    if (list.some((x) => x.id === item.id)) return err('DUPLICATE_ID', `${item.id} exists`);
    list.push(item);
    return ok(undefined);
  };

  const slots: FakeSlots = {
    dockButtons,
    sheets,
    subscriptions,
    assetCalls,
    openedSheet: null,
    registerActionDockButton: (r) => unique(dockButtons, r),
    registerSheet: (r) => unique(sheets, r),
    registerTopButton: () => ok(undefined),
    registerModeScreen: () => ok(undefined),
    setStatusChip: () => undefined,
    registerGardenLayer: () => ok(undefined),
    registerRealtimeSubscription: (r) => unique(subscriptions, r),
    openSheet(id, params) {
      if (!sheets.some((s) => s.id === id)) return err('NOT_FOUND', id);
      slots.openedSheet = params === undefined ? { id } : { id, params };
      changed();
      return ok(undefined);
    },
    closeSheet() {
      slots.openedSheet = null;
      changed();
    },
    updateActionDockButton(id, update) {
      if (!dockButtons.some((b) => b.id === id)) return err('NOT_FOUND', id);
      dockUpdates.set(id, { ...dockUpdates.get(id), ...update });
      changed();
      return ok(undefined);
    },
    getSession: () => session,
    subscribeSession: () => () => undefined,
    assetUrl(id, file) {
      assetCalls.push(file === undefined ? { id } : { id, file });
      const base = approved[id];
      if (base === undefined) return undefined;
      if (base.endsWith('/')) return file ? `${base}${file}` : undefined;
      return file === undefined ? base : undefined;
    },
    get version() {
      return version;
    },
    onChange(listener) {
      changeListeners.add(listener);
      return () => changeListeners.delete(listener);
    },
  };
  return slots;
}
