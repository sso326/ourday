/**
 * A recording stand-in for U1's C4 slot registry (GuestAppSlots), built from the
 * contract only. Screen tests drive U4 pieces through it: they read what U4
 * registered, call the layer's tap handler with a fake layer host, and push
 * realtime messages and catch-up signals into the registered subscription.
 */
import { err, ok, type Result } from '@contracts/common';
import { GARDEN_MAP, type Tile } from '@contracts/garden-map';
import type {
  ActionDockButtonRegistration,
  ActionDockButtonUpdate,
  GardenLayerHost,
  GardenLayerRegistration,
  GardenMarkKind,
  GardenTapHandler,
  GuestAppSlots,
  GuestSession,
  RealtimeSubscriptionRegistration,
  SheetParams,
  SheetRegistration,
} from '@contracts/guest-app-slots';

export const APPROVED_ASSETS: Readonly<Record<string, string>> = {
  'INT-001': '/assets/pixel/interactions/flowers/guest-flowers.png',
  'INT-002': '/assets/ui/bubbles/',
  'UI-001': '/assets/ui/icons/',
};

export interface DrawnSprite {
  readonly tile: Tile;
  readonly asset: string;
  readonly frame: number;
}

/** What a layer drew, by key, so tests can check sprites, marks and labels. */
export interface FakeLayerHost extends GardenLayerHost {
  readonly sprites: Map<string, DrawnSprite>;
  readonly marks: Map<string, { tile: Tile; kind: GardenMarkKind }>;
  readonly labels: Map<string, { tile: Tile; text: string }>;
  readonly focused: Tile[];
  guestTile: Tile;
}

export function createFakeLayerHost(approved: (id: string) => boolean): FakeLayerHost {
  const sprites = new Map<string, DrawnSprite>();
  const marks = new Map<string, { tile: Tile; kind: GardenMarkKind }>();
  const labels = new Map<string, { tile: Tile; text: string }>();
  const focused: Tile[] = [];
  return {
    sprites,
    marks,
    labels,
    focused,
    guestTile: GARDEN_MAP.plumTrunk,
    stopAndGetGuestTile() {
      return this.guestTile;
    },
    showSprite(key, tile, asset, frame) {
      if (!approved(asset)) return false;
      sprites.set(key, { tile, asset, frame });
      return true;
    },
    showMark: (key, tile, kind) => void marks.set(key, { tile, kind }),
    showLabel: (key, tile, text) => void labels.set(key, { tile, text }),
    remove(key) {
      sprites.delete(key);
      marks.delete(key);
      labels.delete(key);
    },
    clear() {
      sprites.clear();
      marks.clear();
      labels.clear();
    },
    focusTile: (tile) => void focused.push(tile),
  };
}

export interface FakeSlots extends GuestAppSlots {
  readonly dockButtons: ActionDockButtonRegistration[];
  readonly sheets: SheetRegistration[];
  readonly layers: GardenLayerRegistration[];
  readonly subscriptions: RealtimeSubscriptionRegistration[];
  readonly dockUpdates: Map<string, ActionDockButtonUpdate>;
  /** The sheet open now, with its params. */
  openedSheet: { id: string; params?: SheetParams } | null;
  readonly opened: Array<{ id: string; params?: SheetParams }>;
  /** Sets the session and tells listeners, as U1's garden screen does. */
  setSession(session: GuestSession): void;
  closeSheet(): void;
  /** Attaches the registered layer to a fresh fake host; returns both. */
  attachLayer(id?: string): { host: FakeLayerHost; onTap: GardenTapHandler };
  dockUpdate(id: string): ActionDockButtonUpdate;
  /** Bumped on every sheet or dock change, for a test shell to re-render. */
  readonly version: number;
  /** Listens to sheet and dock changes; returns the function that stops listening. */
  onChange(listener: () => void): () => void;
}

export function createFakeSlots(
  options: { approved?: Readonly<Record<string, string>>; session?: GuestSession } = {},
): FakeSlots {
  const approved = options.approved ?? APPROVED_ASSETS;
  let session: GuestSession = options.session ?? { guestId: 'guest-me', connected: true };
  const listeners = new Set<(s: GuestSession) => void>();
  const dockButtons: ActionDockButtonRegistration[] = [];
  const sheets: SheetRegistration[] = [];
  const layers: GardenLayerRegistration[] = [];
  const subscriptions: RealtimeSubscriptionRegistration[] = [];
  const dockUpdates = new Map<string, ActionDockButtonUpdate>();
  const opened: Array<{ id: string; params?: SheetParams }> = [];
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
    layers,
    subscriptions,
    dockUpdates,
    openedSheet: null,
    opened,
    registerActionDockButton: (r) => unique(dockButtons, r),
    registerSheet: (r) => unique(sheets, r),
    registerTopButton: () => ok(undefined),
    registerModeScreen: () => ok(undefined),
    setStatusChip: () => undefined,
    registerGardenLayer: (r) => unique(layers, r),
    registerRealtimeSubscription: (r) => unique(subscriptions, r),
    openSheet(id, params) {
      if (!sheets.some((s) => s.id === id)) return err('NOT_FOUND', id);
      const entry = params === undefined ? { id } : { id, params };
      slots.openedSheet = entry;
      opened.push(entry);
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
    subscribeSession(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setSession(next) {
      session = next;
      for (const listener of listeners) listener(next);
    },
    assetUrl(id, file) {
      const base = approved[id];
      if (base === undefined) return undefined;
      if (base.endsWith('/')) return file ? `${base}${file}` : undefined;
      return file === undefined ? base : undefined;
    },
    attachLayer(id) {
      const layer = id ? layers.find((l) => l.id === id) : layers[0];
      if (!layer) throw new Error('no garden layer registered');
      const host = createFakeLayerHost((asset) => approved[asset] !== undefined);
      return { host, onTap: layer.attach(host) };
    },
    dockUpdate: (id) => dockUpdates.get(id) ?? {},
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
