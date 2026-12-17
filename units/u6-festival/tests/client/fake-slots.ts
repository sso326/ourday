/**
 * Stand-ins for U1's C4 pieces in screen tests, built from the contract only
 * (unit-test-instructions "흉내 내기 기준"): a slot registry that records what U6
 * registered, and a garden layer host that records every showSprite / showLargeSprite
 * instead of drawing in Phaser.
 */
import { err, ok, type Result } from '@contracts/common';
import type { Tile } from '@contracts/garden-map';
import type {
  GardenLayerHost,
  GardenLayerRegistration,
  GuestAppSlots,
  GuestSession,
  LargeSpriteSize,
  RealtimeSubscriptionRegistration,
} from '@contracts/guest-app-slots';
import type { GardenState } from '@contracts/garden-state';

/** Catalog paths of the approved assets the fake knows (folder entries end in /). */
export const APPROVED_ASSETS: Readonly<Record<string, string>> = {
  'GAR-008': '/assets/pixel/garden/landmarks/couple-plum-tree.png',
  'GAR-009': '/assets/pixel/garden/landmarks/couple-plum-bloom.png',
  'GAR-010': '/assets/pixel/garden/overlays/',
  'CHR-008': '/assets/pixel/characters/couple/bride.png',
  'CHR-009': '/assets/pixel/characters/couple/groom.png',
  'FES-001': '/assets/editorial/festival/fes-001-welcome.svg',
  'FES-002': '/assets/editorial/festival/',
  'FES-003': '/assets/editorial/festival/',
};

export interface FakeSlots extends GuestAppSlots {
  readonly layers: GardenLayerRegistration[];
  readonly subscriptions: RealtimeSubscriptionRegistration[];
  readonly dockButtons: unknown[];
  readonly sheets: unknown[];
}

export function createFakeSlots(
  options: { approved?: Readonly<Record<string, string>>; session?: GuestSession } = {},
): FakeSlots {
  const approved = options.approved ?? APPROVED_ASSETS;
  const session: GuestSession = options.session ?? { guestId: 'guest-me', connected: true };
  const layers: GardenLayerRegistration[] = [];
  const subscriptions: RealtimeSubscriptionRegistration[] = [];
  const dockButtons: unknown[] = [];
  const sheets: unknown[] = [];
  const unique = <T extends { id: string }>(list: T[], item: T): Result<void> => {
    if (list.some((x) => x.id === item.id)) return err('DUPLICATE_ID', `${item.id} exists`);
    list.push(item);
    return ok(undefined);
  };
  return {
    layers,
    subscriptions,
    dockButtons,
    sheets,
    registerActionDockButton: (r) => {
      dockButtons.push(r);
      return ok(undefined);
    },
    registerSheet: (r) => {
      sheets.push(r);
      return ok(undefined);
    },
    registerTopButton: () => ok(undefined),
    registerModeScreen: () => ok(undefined),
    setStatusChip: () => undefined,
    registerGardenLayer: (r) => unique(layers, r),
    registerRealtimeSubscription: (r) => unique(subscriptions, r),
    openSheet: (id) => err('NOT_FOUND', id),
    updateActionDockButton: (id) => err('NOT_FOUND', id),
    getSession: () => session,
    subscribeSession: () => () => undefined,
    assetUrl(id, file) {
      const base = approved[id];
      if (base === undefined) return undefined;
      if (base.endsWith('/')) return file ? `${base}${file}` : undefined;
      return file === undefined ? base : undefined;
    },
  };
}

export interface DrawnSprite {
  readonly key: string;
  readonly tile: Tile;
  readonly asset: string;
  readonly frame: number;
  readonly size?: LargeSpriteSize;
  /** The file of a folder entry (C4 `file`), e.g. GAR-010 plum-petals-path.png. */
  readonly file?: string;
}

export interface FakeHost extends GardenLayerHost {
  /** What is on screen now, by key. */
  readonly drawn: Map<string, DrawnSprite>;
  /** Every draw call in order (frames of the bloom scene included). */
  readonly history: DrawnSprite[];
  clears: number;
}

/** A host that draws only approved assets, like U1's (FR13.1). */
export function createFakeHost(
  approved: Readonly<Record<string, string>> = APPROVED_ASSETS,
): FakeHost {
  const drawn = new Map<string, DrawnSprite>();
  const history: DrawnSprite[] = [];
  // C4 file rule: a folder entry needs a file, a single-file entry takes none.
  const drawable = (asset: string, file: string | undefined) => {
    const path = approved[asset];
    if (path === undefined) return false;
    return path.endsWith('/') ? file !== undefined : file === undefined;
  };
  const host: FakeHost = {
    drawn,
    history,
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
    focusTile: () => undefined,
  };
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
  modeChangedAt: '2027-02-28T03:00:00.000Z',
  festivalEndedAt: '2027-02-27T05:00:00.000Z',
};
