/**
 * One C4 garden layer's drawing surface (GardenLayerHost), apart from the game engine.
 * Every object is kept under the layer's own key; showing a key again replaces it.
 * Sprites whose sheet is still loading wait and are drawn when it arrives.
 *
 * garden-scene.ts gives each host a LayerCanvas backed by Phaser; tests give a recording
 * one. This file imports no engine and no browser API, so it runs anywhere.
 *
 * Depth rules (avatars sort by their feet, y = tile row * 32 + 16):
 * - showSprite (32 x 32): on the tile, just behind an avatar standing on it.
 * - showLargeSprite: bottom centre of the frame on the tile's bottom centre. On a walkable
 *   tile just behind an avatar standing there and in front of flat 32 px layer sprites; on a
 *   blocked tile (no avatar stands there) in front of the map picture drawn on it, so a plum
 *   bloom stage on the trunk tile covers GAR-008 (U6 code generation plan Step 3).
 *
 * Files: a layer may pass `file` to draw one file of a folder entry (U6 follow-up, Step 27).
 * layerSheetSource decides the URL and sheet key with the C4 assetUrl rule; the garden view
 * logs a file refusal with reportLayerRefusal (an unapproved asset stays a quiet refusal).
 *
 * Whole garden: showWholeGarden goes to the canvas's guest camera (view-variant.ts GuestCamera,
 * U7 BR2.2); a host that turned it on turns it off again when it is disposed.
 */
import { err, ok, type AppError, type Result } from '@contracts/common';
import { TILE_SIZE } from '@contracts/garden-realtime';
import type { AssetId, GardenLayerHost, GardenMarkKind } from '@contracts/guest-app-slots';
import { isWalkable, type GardenMap, type Tile } from '../../domain/garden-map';
import { approvedAssetFile, type BootAsset } from '../asset-files';

export interface FrameSize {
  readonly width: number;
  readonly height: number;
}

/** The 32 x 32 frames showSprite draws. */
export const TILE_FRAME: FrameSize = { width: TILE_SIZE, height: TILE_SIZE };

/** Largest frame side accepted by showLargeSprite (the plum is 96 px; this leaves room). */
export const MAX_LARGE_FRAME_PX = 256;

/** A loaded (or loading) sprite sheet a layer may draw from. */
export interface LayerSheet {
  readonly key: string;
  readonly loaded: boolean;
}

/** Something drawn in the garden that can be taken away again. */
export interface LayerDrawing {
  destroy(): void;
}

/** Where a layer sheet is loaded from, and the key it is kept under. */
export interface LayerSheetSource {
  readonly url: string;
  readonly key: string;
}

/**
 * The URL and sheet key of an approved asset (or one listed file of a folder entry) cut into
 * `frame` px frames. Keys without a file stay as before (`layer-<id>`, `layer-<id>-WxH`); a
 * file adds `/<file>`. Errors: NOT_APPROVED, FILE_REQUIRED, FILE_NOT_LISTED, FILE_NOT_EXPECTED.
 */
export function layerSheetSource(
  assets: readonly BootAsset[],
  approvedIds: ReadonlySet<string>,
  assetId: AssetId,
  frame: FrameSize,
  file?: string,
): Result<LayerSheetSource> {
  const found = approvedIds.has(assetId)
    ? approvedAssetFile(assets, assetId, file)
    : ({ ok: false, code: 'NOT_APPROVED' } as const);
  if (!found.ok) {
    const what = file === undefined ? assetId : `${assetId} file ${file}`;
    return err(found.code, `garden layer cannot draw ${what}: ${found.code}`);
  }
  const isTile = frame.width === TILE_FRAME.width && frame.height === TILE_FRAME.height;
  const base = file === undefined ? `layer-${assetId}` : `layer-${assetId}/${file}`;
  return ok({ url: found.url, key: isTile ? base : `${base}-${frame.width}x${frame.height}` });
}

/**
 * Logs why a layer sheet was refused. An unapproved asset is the usual quiet refusal (FR13.1:
 * a layer may ask before the catalog approves it); a wrong file is a mistake in the layer.
 */
export function reportLayerRefusal(
  error: AppError,
  warn: (message: string) => void = (message) => console.warn(message),
): void {
  if (error.code === 'NOT_APPROVED') return;
  warn(`[garden] ${error.message}`);
}

/** What a layer host needs from the garden view. */
export interface LayerCanvas {
  /**
   * The sheet of an approved asset (or of one listed `file` of a folder entry) cut into frames
   * of `frame` px, starting to load it on first use. null when the catalog did not approve the
   * asset (FR13.1), the file is not allowed (see layerSheetSource), or it failed to load.
   */
  sheet(asset: AssetId, frame: FrameSize, file?: string): LayerSheet | null;
  /** Whether the loaded sheet has this frame. */
  hasFrame(sheetKey: string, frame: number): boolean;
  /** Draws one frame with its top-left corner at (x, y) world px. */
  image(sheetKey: string, frame: number, x: number, y: number, depth: number): LayerDrawing;
  mark(tile: Tile, kind: GardenMarkKind): LayerDrawing;
  label(tile: Tile, text: string): LayerDrawing;
  focusTile(tile: Tile): void;
  stopAndGetGuestTile?(): Tile | null;
  /**
   * Shows the whole garden or gives the camera back to the own avatar (C4 showWholeGarden).
   * Optional: a canvas without a guest camera (the venue screen, test canvases) leaves it out.
   */
  wholeGarden?(on: boolean): void;
  /** The host is gone; the view stops telling it about loaded sheets. */
  forget(host: LayerHost): void;
}

/** A C4 layer host the view hands out; dispose() removes what it drew and stops it. */
export interface LayerHostHandle extends GardenLayerHost {
  dispose(): void;
}

export interface Placement {
  /** Top-left corner, world px. */
  readonly x: number;
  readonly y: number;
  readonly depth: number;
}

/** Where a 32 x 32 layer sprite goes: on the tile, just behind an avatar standing on it. */
export function tileSpritePlacement(tile: Tile): Placement {
  const x = tile.x * TILE_SIZE;
  const y = tile.y * TILE_SIZE;
  return { x, y, depth: y + TILE_SIZE / 2 - 1 };
}

/** Where a large frame goes: bottom centre on the tile's bottom centre (see the file note). */
export function largeSpritePlacement(tile: Tile, size: FrameSize, map: GardenMap): Placement {
  const tileTop = tile.y * TILE_SIZE;
  const x = tile.x * TILE_SIZE + TILE_SIZE / 2 - size.width / 2;
  const y = tileTop + TILE_SIZE - size.height;
  const depth = isWalkable(map, tile) ? tileTop + TILE_SIZE / 2 - 0.5 : tileTop + TILE_SIZE + 0.5;
  return { x, y, depth };
}

function isFrameSize(size: FrameSize): boolean {
  const ok = (n: number) => Number.isInteger(n) && n > 0 && n <= MAX_LARGE_FRAME_PX;
  return ok(size.width) && ok(size.height);
}

interface SpriteWish {
  readonly sheetKey: string;
  readonly frame: number;
  readonly placement: Placement;
}

export class LayerHost implements LayerHostHandle {
  private readonly objects = new Map<string, LayerDrawing>();
  private readonly waiting = new Map<string, SpriteWish>();
  private disposed = false;
  /** This layer turned the whole-garden view on and has not turned it off. */
  private showsWholeGarden = false;

  constructor(
    private readonly canvas: LayerCanvas,
    private readonly map: GardenMap,
  ) {}

  showSprite(key: string, tile: Tile, asset: AssetId, frame: number, file?: string): boolean {
    return this.show(key, asset, frame, TILE_FRAME, tileSpritePlacement(tile), file);
  }

  showLargeSprite(
    key: string,
    tile: Tile,
    asset: AssetId,
    frame: number,
    size: FrameSize,
    file?: string,
  ): boolean {
    if (this.disposed) return false;
    if (!isFrameSize(size) || !Number.isInteger(frame) || frame < 0) {
      this.remove(key);
      return false;
    }
    return this.show(key, asset, frame, size, largeSpritePlacement(tile, size, this.map), file);
  }

  private show(
    key: string,
    asset: AssetId,
    frame: number,
    size: FrameSize,
    placement: Placement,
    file: string | undefined,
  ): boolean {
    if (this.disposed) return false;
    const sheet = this.canvas.sheet(asset, size, file);
    this.remove(key);
    if (!sheet) return false;
    const wish: SpriteWish = { sheetKey: sheet.key, frame, placement };
    if (sheet.loaded) this.draw(key, wish);
    else this.waiting.set(key, wish);
    return true;
  }

  /** The view loaded this sheet: draw what was waiting for it. */
  drawWaiting(sheetKey: string): void {
    if (this.disposed) return;
    for (const [key, wish] of [...this.waiting]) {
      if (wish.sheetKey !== sheetKey) continue;
      this.waiting.delete(key);
      this.draw(key, wish);
    }
  }

  private draw(key: string, wish: SpriteWish): void {
    if (!this.canvas.hasFrame(wish.sheetKey, wish.frame)) return;
    const { x, y, depth } = wish.placement;
    this.objects.set(key, this.canvas.image(wish.sheetKey, wish.frame, x, y, depth));
  }

  showMark(key: string, tile: Tile, kind: GardenMarkKind): void {
    if (this.disposed) return;
    this.remove(key);
    this.objects.set(key, this.canvas.mark(tile, kind));
  }

  showLabel(key: string, tile: Tile, text: string): void {
    if (this.disposed) return;
    this.remove(key);
    this.objects.set(key, this.canvas.label(tile, text));
  }

  remove(key: string): void {
    this.waiting.delete(key);
    this.objects.get(key)?.destroy();
    this.objects.delete(key);
  }

  clear(): void {
    this.waiting.clear();
    for (const object of this.objects.values()) object.destroy();
    this.objects.clear();
  }

  focusTile(tile: Tile): void {
    if (!this.disposed) this.canvas.focusTile(tile);
  }

  stopAndGetGuestTile(): Tile | null {
    return this.disposed ? null : (this.canvas.stopAndGetGuestTile?.() ?? null);
  }

  showWholeGarden(on: boolean): void {
    if (this.disposed) return;
    this.showsWholeGarden = on;
    this.canvas.wholeGarden?.(on);
  }

  dispose(): void {
    if (this.disposed) return;
    this.clear();
    // A layer that goes away gives the camera back to the own avatar (C4 showWholeGarden).
    if (this.showsWholeGarden) this.canvas.wholeGarden?.(false);
    this.showsWholeGarden = false;
    this.disposed = true;
    this.canvas.forget(this);
  }
}
