import { describe, expect, it } from 'vitest';
import {
  GARDEN_MAP,
  GARDEN_MAP_ROWS,
  isWalkable,
  parseGardenMap,
  tileKey,
  type Tile,
} from './garden-map';

const keys = (tiles: readonly Tile[]) => tiles.map(tileKey).sort();
const charAt = (rows: readonly string[], tile: Tile) => rows[tile.y]?.[tile.x];

/** Replaces one character of a map picture (rows are fixed-width strings). */
function withChar(rows: readonly string[], x: number, y: number, ch: string): string[] {
  const next = [...rows];
  const row = next[y] as string;
  next[y] = `${row.slice(0, x)}${ch}${row.slice(x + 1)}`;
  return next;
}

describe('shared garden map (entities.md GardenMap)', () => {
  it('is 36 x 18 tiles and keeps the picture it was built from', () => {
    expect(GARDEN_MAP.width).toBe(36);
    expect(GARDEN_MAP.height).toBe(18);
    expect(GARDEN_MAP.rows).toBe(GARDEN_MAP_ROWS);
    expect(GARDEN_MAP_ROWS.every((row) => [...row].length === 36)).toBe(true);
  });

  it('refuses a character that is not in the legend', () => {
    const bad = withChar(GARDEN_MAP_ROWS, 5, 5, '?');
    expect(() => parseGardenMap(bad)).toThrow(/unknown map character/);
  });

  it("puts the couple's plum tree trunk (M) at (17, 9) and needs exactly one", () => {
    expect(GARDEN_MAP.plumTrunk).toEqual({ x: 17, y: 9 });
    const noTrunk = withChar(GARDEN_MAP_ROWS, 17, 9, '.');
    expect(() => parseGardenMap(noTrunk)).toThrow(/plum tree trunk/);
    const twoTrunks = withChar(GARDEN_MAP_ROWS, 2, 2, 'M');
    expect(() => parseGardenMap(twoTrunks)).toThrow(/plum tree trunk/);
  });

  it('has exactly one arch opening (A)', () => {
    expect(GARDEN_MAP.entryTile).toEqual({ x: 17, y: 16 });
    const twoOpenings = withChar(GARDEN_MAP_ROWS, 2, 2, 'A');
    expect(() => parseGardenMap(twoOpenings)).toThrow(/exactly one arch opening/);
  });

  it('BR1.1 covers the two rows above the plum trunk and the tiles beside it (3 x 3 sprite)', () => {
    const covered = new Set(keys(GARDEN_MAP.coveredTiles));
    const plum = [
      { x: 16, y: 7 },
      { x: 17, y: 7 },
      { x: 18, y: 7 },
      { x: 16, y: 8 },
      { x: 17, y: 8 },
      { x: 18, y: 8 },
      { x: 16, y: 9 },
      { x: 18, y: 9 },
    ];
    for (const tile of plum) expect(covered.has(tileKey(tile))).toBe(true);
    expect(covered.has(tileKey(GARDEN_MAP.plumTrunk))).toBe(false);
  });

  it('BR1.1 covers the row right above each 2 x 2 tree footprint, and the two rows above the arch', () => {
    const covered = new Set(keys(GARDEN_MAP.coveredTiles));
    const trees = [
      { x: 4, y: 2 },
      { x: 5, y: 2 },
      { x: 29, y: 3 },
      { x: 30, y: 3 },
      { x: 26, y: 12 },
      { x: 27, y: 12 },
    ];
    const arch = [14, 15].flatMap((y) => [16, 17, 18].map((x) => ({ x, y })));
    for (const tile of [...trees, ...arch]) expect(covered.has(tileKey(tile))).toBe(true);
    // The footprints themselves are blocked tiles, not covered ones.
    for (const tile of [
      { x: 4, y: 3 },
      { x: 16, y: 16 },
      { x: 17, y: 16 },
    ])
      expect(covered.has(tileKey(tile))).toBe(false);
    expect(GARDEN_MAP.coveredTiles).toHaveLength(8 + 6 + 6);
  });

  it('BR1.1 leaves 380 uncovered grass tiles (14 of the 394 are covered), enough for 360 spots', () => {
    const coveredKeys = new Set(keys(GARDEN_MAP.coveredTiles));
    let grass = 0;
    let coveredGrass = 0;
    GARDEN_MAP_ROWS.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (ch !== '.') return;
        grass += 1;
        if (coveredKeys.has(tileKey({ x, y }))) coveredGrass += 1;
      }),
    );
    expect(grass).toBe(394);
    expect(coveredGrass).toBe(14);
    expect(grass - coveredGrass).toBe(380);
    expect(grass - coveredGrass).toBeGreaterThanOrEqual(360);
  });

  it('keeps the walkable tiles as they were (529), covered or not (BR1.3)', () => {
    let walkable = 0;
    GARDEN_MAP.walkable.forEach((row) => row.forEach((w) => (walkable += w ? 1 : 0)));
    expect(walkable).toBe(529);
    for (const tile of GARDEN_MAP.coveredTiles) {
      const ch = charAt(GARDEN_MAP_ROWS, tile);
      expect(isWalkable(GARDEN_MAP, tile)).toBe(ch === '.' || ch === ',' || ch === '=');
    }
  });

  it('derives covered tiles from the picture: moving a tree moves the tiles it covers', () => {
    let rows = withChar(GARDEN_MAP_ROWS, 4, 3, '.');
    rows = withChar(rows, 5, 3, '.');
    rows = withChar(rows, 8, 6, 'T');
    rows = withChar(rows, 9, 6, 'T');
    const map = parseGardenMap(rows);
    const covered = new Set(keys(map.coveredTiles));
    expect(covered.has('8,5')).toBe(true);
    expect(covered.has('9,5')).toBe(true);
    expect(covered.has('4,2')).toBe(false);
    expect(covered.has('5,2')).toBe(false);
  });

  it('lists each covered tile once, inside the map', () => {
    const list = keys(GARDEN_MAP.coveredTiles);
    expect(new Set(list).size).toBe(list.length);
    for (const tile of GARDEN_MAP.coveredTiles) {
      expect(tile.x).toBeGreaterThanOrEqual(0);
      expect(tile.x).toBeLessThan(36);
      expect(tile.y).toBeGreaterThanOrEqual(0);
      expect(tile.y).toBeLessThan(18);
    }
  });
});
