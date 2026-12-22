/**
 * Stand-ins for U1's C4 pieces in screen tests, built from the contract only
 * (unit-test-instructions "흉내 내기 기준"): a slot registry that records what is registered
 * and keeps dock button updates like U1 does, and a garden layer host that records every
 * showSprite / showLargeSprite / showWholeGarden / focusTile instead of drawing in Phaser.
 */
import { err, ok, type Result } from '@contracts/common';
import type { Tile } from '@contracts/garden-map';
import type {
  ActionDockButtonRegistration,
  ActionDockButtonUpdate,
  GardenLayerHost,
  GardenLayerRegistration,
  GuestAppSlots,
  GuestSession,
  LargeSpriteSize,
  RealtimeSubscriptionRegistration,
  SheetParams,
  SheetRegistration,
} from '@contracts/guest-app-slots';
import type { GardenState } from '@contracts/garden-state';

/** Catalog paths of the approved assets the fake knows (folder entries end in /). */
export const APPROVED_ASSETS: Readonly<Record<string, string>> = {
  'GAR-008': '/assets/pixel/garden/landmarks/couple-plum-tree.png',
  'GAR-009': '/assets/pixel/garden/landmarks/couple-plum-bloom.png',
  'GAR-010': '/assets/pixel/garden/overlays/',
  'CHR-008': '/assets/pixel/characters/couple/bride.png',
  'CHR-009': '/assets/pixel/characters/couple/groom.png',
  'INT-001': '/assets/pixel/interactions/flowers.png',
  'INT-002': '/assets/pixel/interactions/',
  'UI-001': '/assets/ui/icons/',
  'MEM-001': '/assets/editorial/memory/mem-001-banner.svg',
};

export interface FakeSlots extends GuestAppSlots {
  readonly layers: GardenLayerRegistration[];
  readonly subscriptions: RealtimeSubscriptionRegistration[];
  readonly dockButtons: ActionDockButtonRegistration[];
  readonly sheets: SheetRegistration[];
  readonly updates: Record<string, ActionDockButtonUpdate>;
  readonly opened: Array<{ id: string; params?: SheetParams }>;
  /** Called when a dock button update arrives (U1 draws the dock again then). */
  onUpdate: (() => void) | null;
}

export function createFakeSlots(
  options: { approved?: Readonly<Record<string, string>>; session?: GuestSession } = {},
): FakeSlots {
  const approved = options.approved ?? APPROVED_ASSETS;
  const session: GuestSession = options.session ?? { guestId: 'guest-me', connected: true };
  const layers: GardenLayerRegistration[] = [];
  const subscriptions: RealtimeSubscriptionRegistration[] = [];
  const dockButtons: ActionDockButtonRegistration[] = [];
  const sheets: SheetRegistration[] = [];
  const updates: Record<string, ActionDockButtonUpdate> = {};
  const opened: Array<{ id: string; params?: SheetParams }> = [];
  const unique = <T extends { id: string }>(list: T[], item: T): Result<void> => {
    if (list.some((x) => x.id === item.id)) return err('DUPLICATE_ID', `${item.id} exists`);
    list.push(item);
    return ok(undefined);
  };
  const slots: FakeSlots = {
    layers,
    subscriptions,
    dockButtons,
    sheets,
    updates,
    opened,
    onUpdate: null,
    registerActionDockButton: (r) => unique(dockButtons, r),
    registerSheet: (r) => unique(sheets, r),
    registerTopButton: () => ok(undefined),
    registerModeScreen: () => ok(undefined),
    setStatusChip: () => undefined,
    registerGardenLayer: (r) => unique(layers, r),
    registerRealtimeSubscription: (r) => unique(subscriptions, r),
    openSheet: (id, params) => {
      if (!sheets.some((s) => s.id === id)) return err('NOT_FOUND', id);
      opened.push(params === undefined ? { id } : { id, params });
      return ok(undefined);
    },
    updateActionDockButton: (id, update) => {
      if (!dockButtons.some((b) => b.id === id)) return err('NOT_FOUND', id);
      updates[id] = { ...updates[id], ...update };
      slots.onUpdate?.();
      return ok(undefined);
    },
    getSession: () => session,
    subscribeSession: () => () => undefined,
    assetUrl(id, file) {
      const base = approved[id];
      if (base === undefined) return undefined;
      if (base.endsWith('/')) return file ? `${base}${file}` : undefined;
      return file === undefined ? base : undefined;
    },
  };
  return slots;
}

export interface DockView {
  readonly id: string;
  readonly label: string;
  readonly disabled: boolean;
}

/** The dock as U1 shows it for a state: visible buttons by order, label by the C4 order. */
export function visibleDock(slots: FakeSlots, state: GardenState): DockView[] {
  return [...slots.dockButtons]
    .filter((b) => b.visibleWhen(state))
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
    .map((b) => {
      const update = slots.updates[b.id];
      const label = update?.label ?? b.labelWhen?.(state) ?? b.label;
      return { id: b.id, label, disabled: update?.disabled === true };
    });
}

/** Presses a dock button the way U1's dock does (onPress, else open its sheet). */
export function pressDock(slots: FakeSlots, id: string): void {
  const button = slots.dockButtons.find((b) => b.id === id);
  if (!button) throw new Error(`no dock button ${id}`);
  if (button.onPress) button.onPress();
  else slots.openSheet(button.opensSheet);
}

export interface DrawnSprite {
  readonly key: string;
  readonly tile: Tile;
  readonly asset: string;
  readonly frame: number;
  readonly size?: LargeSpriteSize;
  readonly file?: string;
}

export interface FakeHost extends GardenLayerHost {
  /** What is on screen now, by key. */
  readonly drawn: Map<string, DrawnSprite>;
  readonly history: DrawnSprite[];
  /** Every showWholeGarden value in order. */
  readonly wholeGarden: boolean[];
  readonly focused: Tile[];
  clears: number;
}

/** A host that draws only approved assets, like U1's (FR13.1). `withWhole: false` leaves showWholeGarden out. */
export function createFakeHost(
  options: { approved?: Readonly<Record<string, string>>; withWhole?: boolean } = {},
): FakeHost {
  const approved = options.approved ?? APPROVED_ASSETS;
  const drawn = new Map<string, DrawnSprite>();
  const history: DrawnSprite[] = [];
  const drawable = (asset: string, file: string | undefined) => {
    const path = approved[asset];
    if (path === undefined) return false;
    return path.endsWith('/') ? file !== undefined : file === undefined;
  };
  const host: FakeHost = {
    drawn,
    history,
    wholeGarden: [],
    focused: [],
    clears: 0,
    showSprite(key, tile, asset, frame, file) {
      if (!drawable(asset, file)) return false;
      const sprite = { key, tile, asset, frame, ...(file === undefined ? {} : { file }) };
      drawn.set(key, sprite);
      history.push(sprite);
      return true;
    },
    showLargeSprite(key, tile, asset, frame, size, file) {
      if (!drawable(asset, file)) return false;
      const sprite = { key, tile, asset, frame, size, ...(file === undefined ? {} : { file }) };
      drawn.set(key, sprite);
      history.push(sprite);
      return true;
    },
    showMark: () => undefined,
    showLabel: () => undefined,
    remove: (key) => void drawn.delete(key),
    clear() {
      host.clears += 1;
      drawn.clear();
    },
    focusTile: (tile) => void host.focused.push(tile),
  };
  if (options.withWhole !== false) {
    host.showWholeGarden = (on) => void host.wholeGarden.push(on);
  }
  return host;
}

export const NORMAL: GardenState = {
  mode: 'normal',
  photoUploadsOpen: true,
  modeChangedAt: '2027-02-27T02:00:00.000Z',
  undoableUntil: null,
  festivalEndedAt: null,
  weddingInfo: {
    weddingDate: '2027-02-27',
    venueName: '예식장',
    invitationUrl: 'https://invitation.test',
    retentionUntil: '2028-02-27',
    deletionContact: '연락처',
  },
};

export const FESTIVAL: GardenState = {
  ...NORMAL,
  mode: 'festival',
  modeChangedAt: '2027-02-27T03:00:00.000Z',
  undoableUntil: '2027-02-27T03:01:00.000Z',
};

export const MEMORY: GardenState = {
  ...NORMAL,
  mode: 'memory',
  photoUploadsOpen: false,
  modeChangedAt: '2027-02-28T03:00:00.000Z',
  festivalEndedAt: '2027-02-27T05:00:00.000Z',
};
