/**
 * What the Memory Garden screen draws (rules.md BR3.1 to BR3.3; frontend-components.md):
 * the banner (always, in memory), its ornament, the full plum bloom on the trunk, the couple
 * beside it and the petals on the path, each only when its picture slot is filled AND the picture is approved
 * for memory. Outside memory nothing is drawn (the Festival layer is U6's, the normal garden
 * U1's). The pictures stay still: nothing here moves, so reduced motion changes nothing.
 */
import { GARDEN_MAP, tileKey, type Tile } from '@contracts/garden-map';
import type { Mode as GardenMode } from '@contracts/common';
import type { AssetId, LargeSpriteSize } from '@contracts/guest-app-slots';

/** One frame of a sheet bigger than a tile, drawn with showLargeSprite. */
export interface SpriteArt {
  readonly asset: AssetId;
  readonly frame: number;
  readonly size: LargeSpriteSize;
}

/** A single-file entry, or one file of a folder entry. */
export interface FileArt {
  readonly asset: AssetId;
  readonly file?: string;
}

/** A single-row sheet of square frames. */
export interface SheetArt extends FileArt {
  readonly frameSize: number;
  readonly frames: number;
}

export interface MemoryArtSlots {
  /** The full bloom on the plum trunk (GAR-009 frame 2). */
  readonly bloom: SpriteArt | null;
  /** Petals lying on the path tiles, one 32 px frame per tile (GAR-010 path sheet). */
  readonly pathPetals: SheetArt | null;
  /** The bride beside the plum tree (CHR-008 frame 0, facing front). */
  readonly bride: SpriteArt | null;
  /** The groom beside the plum tree (CHR-009 frame 0, facing front). */
  readonly groom: SpriteArt | null;
  /** The banner ornament (MEM-001). */
  readonly bannerOrnament: FileArt | null;
  /** The farewell picture (MEM-002), drawn by the server page. */
  readonly farewell: FileArt | null;
}

/** C4 showSprite draws one tile: a path sheet whose frames are not 32 px is not drawn. */
export const TILE_FRAME_SIZE = 32;

export interface PetalSprite {
  readonly key: string;
  readonly tile: Tile;
  readonly frame: number;
}

export interface MemoryView {
  readonly banner: boolean;
  readonly ornament: FileArt | null;
  readonly bloom: SpriteArt | null;
  readonly bride: SpriteArt | null;
  readonly groom: SpriteArt | null;
  readonly pathPetals: { readonly art: SheetArt; readonly sprites: readonly PetalSprite[] } | null;
}

export const NOTHING: MemoryView = {
  banner: false,
  ornament: null,
  bloom: null,
  bride: null,
  groom: null,
  pathPetals: null,
};

/** The bloom stands on the shared map's plum trunk, covering GAR-008 like U6's does. */
export const PLUM_TRUNK_TILE: Tile = GARDEN_MAP.plumTrunk;

/**
 * The couple stand on the grass in front of the trunk, one tile left and right of it: the same
 * tiles as in U6's Festival (BR3.1), worked out here because Units share no code.
 */
export const BRIDE_TILE: Tile = { x: PLUM_TRUNK_TILE.x - 1, y: PLUM_TRUNK_TILE.y + 1 };
export const GROOM_TILE: Tile = { x: PLUM_TRUNK_TILE.x + 1, y: PLUM_TRUNK_TILE.y + 1 };

/** Every path tile (=) of the shared map that no tall sprite hides, row by row. */
export function pathPetalTiles(): Tile[] {
  const covered = new Set(GARDEN_MAP.coveredTiles.map(tileKey));
  const tiles: Tile[] = [];
  GARDEN_MAP.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] === '=' && !covered.has(tileKey({ x, y }))) tiles.push({ x, y });
    }
  });
  return tiles;
}

/** A fixed frame per tile, so the petals look scattered and stay put on a redraw. */
export function pathPetalFrame(tile: Tile, frames: number): number {
  return (tile.x * 7 + tile.y * 13) % frames;
}

export const petalKey = (tile: Tile): string => `petal:${tile.x},${tile.y}`;

/**
 * The view for a mode. `approvedForMemory(assetId, file)` says whether the picture may be used
 * (in the browser: C4 assetUrl answers for it); the real table keeps slots without usage memory
 * null anyway (BR3.3), which the build test checks.
 */
export function memoryView(
  mode: GardenMode,
  art: MemoryArtSlots,
  approvedForMemory: (asset: AssetId, file?: string) => boolean,
): MemoryView {
  if (mode !== 'memory') return NOTHING;
  const usable = <T extends FileArt>(slot: T | null): T | null =>
    slot !== null && approvedForMemory(slot.asset, slot.file) ? slot : null;
  const petals = usable(art.pathPetals);
  const drawablePetals =
    petals !== null && petals.frameSize === TILE_FRAME_SIZE && petals.frames > 0 ? petals : null;
  return {
    banner: true,
    ornament: usable(art.bannerOrnament),
    bloom: usable(art.bloom),
    bride: usable(art.bride),
    groom: usable(art.groom),
    pathPetals:
      drawablePetals === null
        ? null
        : {
            art: drawablePetals,
            sprites: pathPetalTiles().map((tile) => ({
              key: petalKey(tile),
              tile,
              frame: pathPetalFrame(tile, drawablePetals.frames),
            })),
          },
  };
}
