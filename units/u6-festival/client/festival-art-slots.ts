/**
 * The Festival picture slots (code generation plan Step 11, Step 19; rules.md BR2.5):
 * every picture U6 draws comes from this table and only from approved catalog entries
 * (project.md Forbidden, team.md Code Style). A slot that is null is not drawn, and the
 * screen falls back to the usual garden (GAR-008) or the Paper card. Fill a slot only
 * after both people approved the picture in assets/asset-catalog.json; the build test
 * (tests/build/assets.test.ts) checks every id here is approved.
 *
 * Batch 04 (approved 2026-12-16): GAR-009 bloom stages, GAR-010 petals, CHR-008 bride,
 * CHR-009 groom, FES-001 welcome, FES-002 message cards, FES-003 photo frames.
 */
import { GARDEN_MAP, tileKey, type Tile } from '@contracts/garden-map';
import type { AssetId, LargeSpriteSize } from '@contracts/guest-app-slots';

/** One frame of a sprite sheet bigger than a tile, drawn with showLargeSprite. */
export interface SpriteArt {
  readonly asset: AssetId;
  readonly frame: number;
  readonly size: LargeSpriteSize;
}

/** A picture used in the screen (HTML): a single-file entry, or one file of a folder entry. */
export interface FileArt {
  readonly asset: AssetId;
  readonly file?: string;
}

/** A single-row sheet of square frames played in order (falling petals). */
export interface SheetArt extends FileArt {
  readonly frameSize: number;
  readonly frames: number;
}

export interface FestivalArtSlots {
  /** Bud, half bloom, full bloom, drawn on the plum trunk tile. */
  readonly bloomStages: readonly [SpriteArt | null, SpriteArt | null, SpriteArt | null];
  /** Petals falling over the garden (screen overlay). */
  readonly fallingPetals: SheetArt | null;
  /**
   * Petals lying on the path tiles: one 32 px frame per path tile, drawn with C4 showSprite
   * and its `file` value (the U6 follow-up contract change, #24). A
   * sheet whose frames are not 32 px is not drawn.
   */
  readonly pathPetals: SheetArt | null;
  readonly bride: SpriteArt | null;
  readonly groom: SpriteArt | null;
  readonly welcome: FileArt | null;
  /** Message card background on a phone (portrait). */
  readonly messageMobile: FileArt | null;
  /** Message card background on the venue screen (landscape). */
  readonly messageLandscape: FileArt | null;
  /** Photo frames, used in turn. Empty: photos show on the Paper card. */
  readonly photoFrames: readonly FileArt[];
}

const BLOOM_SIZE = { width: 96, height: 96 } as const;
const COUPLE_SIZE = { width: 32, height: 48 } as const;

export const FESTIVAL_ART: FestivalArtSlots = {
  bloomStages: [
    { asset: 'GAR-009', frame: 0, size: BLOOM_SIZE },
    { asset: 'GAR-009', frame: 1, size: BLOOM_SIZE },
    { asset: 'GAR-009', frame: 2, size: BLOOM_SIZE },
  ],
  fallingPetals: { asset: 'GAR-010', file: 'plum-petals-falling.png', frameSize: 16, frames: 4 },
  pathPetals: { asset: 'GAR-010', file: 'plum-petals-path.png', frameSize: 32, frames: 4 },
  // Frame 0 is idle0 facing front (CHR-008 / CHR-009 sheet layout).
  bride: { asset: 'CHR-008', frame: 0, size: COUPLE_SIZE },
  groom: { asset: 'CHR-009', frame: 0, size: COUPLE_SIZE },
  welcome: { asset: 'FES-001' },
  messageMobile: { asset: 'FES-002', file: 'fes-002-message-mobile.svg' },
  messageLandscape: { asset: 'FES-002', file: 'fes-002-message-landscape.svg' },
  photoFrames: [
    { asset: 'FES-003', file: 'fes-003-frame-a.svg' },
    { asset: 'FES-003', file: 'fes-003-frame-b.svg' },
  ],
};

/** Every asset id the table names (for the approval check). */
export function artAssetIds(art: FestivalArtSlots): string[] {
  const ids = [
    ...art.bloomStages.map((s) => s?.asset),
    art.fallingPetals?.asset,
    art.pathPetals?.asset,
    art.bride?.asset,
    art.groom?.asset,
    art.welcome?.asset,
    art.messageMobile?.asset,
    art.messageLandscape?.asset,
    ...art.photoFrames.map((f) => f.asset),
  ];
  return [...new Set(ids.filter((id): id is string => id !== undefined))];
}

/** The bloom stands on the shared map's plum trunk (M), so it covers GAR-008. */
export const PLUM_TRUNK_TILE: Tile = GARDEN_MAP.plumTrunk;
/**
 * The couple stand on the grass in front of the trunk, one tile left and right of it
 * (garden-avatar.md O-5 leaves the tiles open; decision, see README).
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
