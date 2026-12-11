import { describe, expect, it } from 'vitest';
import {
  GARDEN_MAP,
  GARDEN_MAP_ROWS,
  isWalkable,
  parseGardenMap,
  reachableTiles,
  tileOf,
} from '../../domain/garden-map';

describe('GardenMap configuration', () => {
  it('is 36 x 18 tiles', () => {
    expect(GARDEN_MAP.width).toBe(36);
    expect(GARDEN_MAP.height).toBe(18);
    expect(GARDEN_MAP.walkable).toHaveLength(18);
    expect(GARDEN_MAP.walkable.every((row) => row.length === 36)).toBe(true);
  });

  it('puts the entry position at the arch opening centre (560, 528), on a walkable tile', () => {
    expect(GARDEN_MAP.entryPosition).toEqual({ x: 560, y: 528 });
    expect(isWalkable(GARDEN_MAP, tileOf(GARDEN_MAP.entryPosition))).toBe(true);
  });

  it('BR7.2 connects every walkable tile to the entry', () => {
    const reachable = reachableTiles(GARDEN_MAP, GARDEN_MAP.entryTile);
    let walkableCount = 0;
    GARDEN_MAP.walkable.forEach((row) => row.forEach((w) => (walkableCount += w ? 1 : 0)));
    expect(reachable.size).toBe(walkableCount);
  });

  it('BR7.2 reaches a tile next to the north, south, east and west edges', () => {
    const tiles = [...reachableTiles(GARDEN_MAP, GARDEN_MAP.entryTile).keys()].map((k) =>
      k.split(',').map(Number),
    );
    expect(tiles.some(([, y]) => y === 1)).toBe(true);
    expect(tiles.some(([, y]) => y === 16)).toBe(true);
    expect(tiles.some(([x]) => x === 1)).toBe(true);
    expect(tiles.some(([x]) => x === 34)).toBe(true);
  });

  it('blocks the arch pillars and lets the opening through', () => {
    expect(isWalkable(GARDEN_MAP, { x: 16, y: 16 })).toBe(false);
    expect(isWalkable(GARDEN_MAP, { x: 18, y: 16 })).toBe(false);
    expect(isWalkable(GARDEN_MAP, { x: 17, y: 16 })).toBe(true);
    expect(isWalkable(GARDEN_MAP, { x: 17, y: 17 })).toBe(false); // fence
  });

  it("puts the couple's plum tree on a grass island ringed by path, opposite the arch", () => {
    const trunk = { x: 17, y: 9 };
    expect(GARDEN_MAP_ROWS[trunk.y]![trunk.x]).toBe('M');
    expect(isWalkable(GARDEN_MAP, trunk)).toBe(false);
    expect(trunk.x).toBe(GARDEN_MAP.entryTile.x);
    // island grass around the trunk, then a full ring of path
    for (let y = 7; y <= 10; y += 1)
      for (let x = 15; x <= 19; x += 1)
        if (x !== trunk.x || y !== trunk.y) expect(GARDEN_MAP_ROWS[y]![x]).toBe('.');
    for (let x = 14; x <= 20; x += 1) {
      expect(GARDEN_MAP_ROWS[6]![x]).toBe('=');
      expect(GARDEN_MAP_ROWS[11]![x]).toBe('=');
    }
    for (let y = 6; y <= 11; y += 1) {
      expect(GARDEN_MAP_ROWS[y]![14]).toBe('=');
      expect(GARDEN_MAP_ROWS[y]![20]).toBe('=');
    }
  });

  it('treats tiles outside the map as blocked', () => {
    expect(isWalkable(GARDEN_MAP, { x: -1, y: 5 })).toBe(false);
    expect(isWalkable(GARDEN_MAP, { x: 36, y: 5 })).toBe(false);
  });

  it('fails fast on a malformed map picture', () => {
    expect(() => parseGardenMap(GARDEN_MAP_ROWS.slice(1))).toThrow(/18 rows/);
    const noArch = GARDEN_MAP_ROWS.map((r) => r.replace('A', '='));
    expect(() => parseGardenMap(noArch)).toThrow(/arch opening/);
    const bad = [...GARDEN_MAP_ROWS];
    bad[3] = `${bad[3]!.slice(0, 35)}?`;
    expect(() => parseGardenMap(bad)).toThrow(/unknown map character/);
  });
});
