/**
 * C4 guest app slots (owner U1). Feature Units plug screen pieces into the
 * guest app shell; a piece never calls another Unit's piece directly.
 *
 * Rules: icons and pictures use approved catalog IDs only (FR13.1); screen copy
 * is Korean only (NFR5); pieces only read GardenState (C2).
 *
 * Change log:
 * - Garden layers, realtime subscriptions, sheet params and titles, the guest session,
 *   dock button updates and icon frames, and approved asset URLs are added for U4
 *   flowers (U4 functional design [Q3] A, "공유 계약과 다른 폴더에 필요한 변경" 2).
 *   Additive only: with nothing registered the app looks and behaves as before.
 *   Exact names and shapes are reviewed by the other person in the contract PR.
 * - ActionDockButtonRegistration.icon becomes optional for U5 photos (U5 functional
 *   design [Q4] C, "공유 계약과 다른 폴더에 필요한 변경" 2): a button without an icon
 *   shows its label only. Buttons that pass an icon (U4) are unchanged.
 * - For U6 Festival (U6 functional design "공유 계약과 다른 폴더에 필요한 변경" 3, U6 code
 *   generation plan Step 3): a garden layer overlay receives `{ gardenState }`
 *   (GardenOverlayProps) so it knows the mode; an overlay that takes no values (U4) still
 *   fits. GardenLayerHost gains showLargeSprite for frames bigger than a tile (the 96 x 96
 *   plum bloom stages, the 32 x 48 couple avatars), drawn with the frame's bottom centre on
 *   the tile's bottom centre. It is optional so hosts written before it (test stand-ins)
 *   still conform; U1's garden view always has it. Additive only.
 * - U6 follow-up (U6 code generation plan Step 26-27, decided by both 2026-12-17): showSprite
 *   and showLargeSprite take an optional last value `file`, so a layer can draw one file of a
 *   multi-file approved asset (the path petals, GAR-010 `plum-petals-path.png`). Same rule as
 *   assetUrl: a folder entry needs one of the files the catalog lists for it, a single-file
 *   entry takes none; anything else draws nothing, returns false and is logged by the host.
 *   Callers that pass no file are unchanged. Additive only.
 * - For U7 Memory Garden (U7 functional design BR2.2, [Q2] A, "공유 계약과 다른 폴더에 필요한
 *   변경"; U7 code generation plan Step 3): GardenLayerHost gains showWholeGarden(on), optional
 *   like showLargeSprite. On, the guest garden's camera stops following the avatar and shows
 *   the whole garden (a zoom below 1 on a phone); off, it follows the avatar at zoom 2 again.
 *   A layer that goes away while it had it on gives the following back. The venue screen
 *   ignores it. ActionDockButtonRegistration gains labelWhen(state), so a button can be named
 *   by the garden state (U5 "사진" reads "사진 보기" in Memory Garden); a label set with
 *   updateActionDockButton still comes first. Both optional: nothing changes for pieces and
 *   hosts that leave them out. Additive only.
 * - U7 follow-up (U7 BR2.2, decided by both 2026-12-17): focusTile also moves the camera while
 *   the whole garden is shown, so "내 꽃 보기" goes to the flower; before, it did nothing there.
 *   No type changes.
 *
 * Changing this folder needs a review by the other person (team.md Way of Working).
 */
import type { ComponentType } from 'react';
import type { GuestId, Mode, Result } from './common';
import type { GardenRoom } from './garden-rooms';
import type { Tile } from './garden-map';
import type { ServerMessage, ServerMessageType } from './garden-realtime';
import type { GardenState } from './garden-state';

/** An approved asset id from assets/asset-catalog.json. */
export type AssetId = string;

/** Values a piece passes when it opens a sheet with openSheet(id, params). */
export type SheetParams = Readonly<Record<string, unknown>>;

export interface SheetProps {
  readonly gardenState: GardenState;
  /** Given only when the sheet was opened with openSheet(id, params). */
  readonly params?: SheetParams;
  /** Closes the sheet and returns focus to the control that opened it. */
  close(): void;
}

export interface ScreenProps {
  readonly gardenState: GardenState;
}

export type SheetComponent = ComponentType<SheetProps>;
export type ScreenComponent = ComponentType<ScreenProps>;

/** One frame of a single-row sprite sheet of square frames (e.g. one INT-001 flower). */
export interface IconFrame {
  /** 0-based frame index, left to right. */
  readonly index: number;
  /** Frame width and height in the sheet, px. Drawn at 32 x 32. */
  readonly size: number;
}

export interface ActionDockButtonRegistration {
  readonly id: string;
  readonly order: number;
  readonly label: string;
  /**
   * Approved catalog icon. Optional: without one (or before its asset is approved) the
   * dock draws the label only, with the same touch target (U5 BR7.1, [Q4] C).
   */
  readonly icon?: AssetId;
  /** For approved folder assets, the exact listed icon filename. */
  readonly iconFile?: string;
  /** Show only this frame of the icon sheet instead of the whole picture. Needs `icon`. */
  readonly iconFrame?: IconFrame;
  readonly opensSheet: string;
  /** Omit for actions available in every room. */
  readonly rooms?: readonly GardenRoom[];
  /** When given, a press calls this instead of opening `opensSheet`. */
  readonly onPress?: () => void;
  readonly visibleWhen: (state: GardenState) => boolean;
  /**
   * The label for this garden state (U7 BR2.2). The shell shows, in this order: the label set
   * with updateActionDockButton, then labelWhen(state), then `label`. Called again when the
   * state changes; when it throws, `label` is shown and the error is logged.
   */
  readonly labelWhen?: (state: GardenState) => string;
}

/** What a piece may change on its own dock button after registering it. */
export interface ActionDockButtonUpdate {
  readonly label?: string;
  /** Shown but cannot be pressed; the note says why. */
  readonly disabled?: boolean;
  /** Short Korean reason shown with the button and read as its description; null clears it. */
  readonly note?: string | null;
}

export interface SheetRegistration {
  readonly id: string;
  /** Title for a sheet opened with openSheet; otherwise the opening button's label is used. */
  readonly title?: string;
  readonly component: SheetComponent;
  /** Optional back destination when closing a detail opened from another sheet. */
  readonly closeTo?: (params: SheetParams | undefined) => { id: string; params?: SheetParams } | null;
}

export interface TopButtonRegistration {
  readonly id: string;
  readonly order: number;
  readonly label: string;
  readonly opensSheet: string;
}

export interface ModeScreenRegistration {
  readonly mode: Mode;
  readonly component: ScreenComponent;
}

export const STATUS_CHIP_STATES = ['connected', 'disconnected', 'reconnecting'] as const;
export type StatusChipState = (typeof STATUS_CHIP_STATES)[number];

// ---------------------------------------------------------------------------
// Garden layers: pieces draw on map tiles of the shared garden map
// ---------------------------------------------------------------------------

export type GardenMarkKind = 'ring' | 'plus';

/** Frame size in px of a sprite sheet drawn with showLargeSprite (e.g. 96 x 96, 32 x 48). */
export interface LargeSpriteSize {
  readonly width: number;
  readonly height: number;
}

/**
 * Drawing surface one layer gets while the garden view is up. Objects are kept per
 * `key` inside the layer: showing a key again replaces what it showed. Lower tiles
 * are drawn in front (a sprite on a tile sits just behind an avatar standing on it).
 */
export interface GardenLayerHost {
  /**
   * Draws frame `frame` of an approved 32 x 32 sprite sheet on the tile. Returns false
   * and draws nothing when the asset is not approved (FR13.1).
   * `file` picks one file of a folder entry (path ending in /): it must be one of the files
   * the catalog lists for it. A folder entry without `file`, an unlisted file, or a `file` on
   * a single-file entry returns false, draws nothing and is logged.
   */
  showSprite(key: string, tile: Tile, asset: AssetId, frame: number, file?: string): boolean;
  /**
   * Draws frame `frame` (0-based, left to right then top to bottom) of an approved sprite
   * sheet whose frames are `size` px, with the frame's bottom centre on the tile's bottom
   * centre. On a walkable tile it is just behind an avatar standing there; on a blocked tile
   * (the plum trunk) it is in front of the map picture on that tile, so a bloom stage covers
   * GAR-008. Returns false and draws nothing when the asset is not approved (FR13.1) or the
   * size or frame is not a whole number of px or frames. Optional: hosts written before it
   * may leave it out, and a caller then draws nothing. `file` follows the showSprite rule.
   */
  showLargeSprite?(
    key: string,
    tile: Tile,
    asset: AssetId,
    frame: number,
    size: LargeSpriteSize,
    file?: string,
  ): boolean;
  /** A dashed Paper ring ('ring') or a plus marker ('plus') on the tile. */
  showMark(key: string, tile: Tile, kind: GardenMarkKind): void;
  /** A plain-text name plate above the tile (never HTML). */
  showLabel(key: string, tile: Tile, text: string): void;
  remove(key: string): void;
  /** Removes everything this layer drew. */
  clear(): void;
  /**
   * Moves the camera to the tile at zoom 2; it follows the guest's avatar again once it walks.
   * While showWholeGarden is on it also goes to the tile, and the whole garden comes back once
   * the avatar walks. The venue screen ignores it.
   */
  focusTile(tile: Tile): void;
  /** Stops the current walk and returns the tile occupied by the guest avatar. */
  stopAndGetGuestTile?(): Tile | null;
  /**
   * true: the camera stops following the guest's avatar and shows the whole garden, centred,
   * at the zoom that fits it on the screen (below 1 on a phone); it fits again when the screen
   * size changes, and the avatar walking does not bring the following back. false: zoom 2 and
   * following the avatar again. Asking for what is shown already changes nothing. When the
   * layer that turned it on goes away, the following comes back. The venue screen ignores it.
   * Optional: hosts written before it may leave it out, and a caller then changes nothing.
   */
  showWholeGarden?(on: boolean): void;
}

export interface GardenTapResult {
  /** True when this layer used the tap; later layers do not see it. */
  readonly handled: boolean;
  /** Whether the guest's avatar still walks to the tapped tile. */
  readonly walk: boolean;
}

export type GardenTapHandler = (tile: Tile) => GardenTapResult;

/** What a garden layer overlay receives: the current C2 garden state, read only. */
export interface GardenOverlayProps {
  readonly finale?: boolean; readonly heartPulse?: number;
  readonly sendHeart?: () => void;
  readonly portrait?: (demo: boolean) => import('react').ReactNode;
  readonly gardenState: GardenState;
}

export interface GardenLayerRegistration {
  readonly id: string;
  /**
   * Called each time the garden view is ready (again after it is rebuilt). Returns the
   * tap handler; taps reach layers before the avatar walks, in registration order.
   */
  attach(host: GardenLayerHost): GardenTapHandler;
  /** Called when the garden view goes away; the host does nothing after this. */
  detach?(): void;
  /**
   * Screen content over the garden (banners, an off-screen list for screen readers). It gets
   * the current garden state and is drawn again when the state changes; it is drawn once the
   * state is known. A component that takes no values fits too.
   */
  readonly overlay?: ComponentType<GardenOverlayProps>;
}

// ---------------------------------------------------------------------------
// Realtime subscriptions (C3 server messages through U1's garden connection)
// ---------------------------------------------------------------------------

export interface RealtimeSubscriptionRegistration {
  readonly id: string;
  /** C3 server message types this piece wants. */
  readonly types: readonly ServerMessageType[];
  onMessage(message: ServerMessage): void;
  /**
   * C3 catch-up rule: called after a reconnect (every sessionReady after the first)
   * and when the app becomes visible again. The piece re-reads its full state.
   */
  onCatchUp(): void;
}

/** The guest the app knows and whether the garden connection is up. */
export interface GuestSession {
  /** null until the guest has entered the garden. */
  readonly guestId: GuestId | null;
  readonly connected: boolean;
}

/**
 * Registration surface handed to feature Units at composition time.
 * Errors: DUPLICATE_ID (register*), NOT_FOUND (openSheet, updateActionDockButton).
 */
export interface GuestAppSlots {
  registerActionDockButton(registration: ActionDockButtonRegistration): Result<void>;
  registerSheet(registration: SheetRegistration): Result<void>;
  registerTopButton(registration: TopButtonRegistration): Result<void>;
  registerModeScreen(registration: ModeScreenRegistration): Result<void>;
  /** U1 sets connected (chip hidden); U2 sets disconnected and reconnecting. */
  setStatusChip(state: StatusChipState): void;
  registerGardenLayer(registration: GardenLayerRegistration): Result<void>;
  registerRealtimeSubscription(registration: RealtimeSubscriptionRegistration): Result<void>;
  /** Opens a registered sheet from a piece (for example a flower card for one flower). */
  openSheet(id: string, params?: SheetParams): Result<void>;
  updateActionDockButton(id: string, update: ActionDockButtonUpdate): Result<void>;
  getSession(): GuestSession;
  /** Returns the function that stops listening. */
  subscribeSession(listener: (session: GuestSession) => void): () => void;
  /**
   * URL of an approved asset, or undefined when the catalog did not approve it (FR13.1).
   * A folder entry (path ending in /) needs `file`, one plain file name in that folder
   * (one of the files the catalog lists for it); a single-file entry takes no `file`.
   */
  assetUrl(id: AssetId, file?: string): string | undefined;
}
