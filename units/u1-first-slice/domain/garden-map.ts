/**
 * Garden map (entities.md GardenMap). Proposed layout (plan Assumptions): the two
 * people can edit the picture below; tests/domain/garden-map.test.ts re-checks
 * BR7.2 (everything walkable is connected and reaches all four edges).
 *
 * Legend (one character = one 32 px tile):
 *   #  picket fence (GAR-005), blocked
 *   .  grass (GAR-001)
 *   ,  grass with a flower clump (GAR-003), walkable
 *   =  path (GAR-002), walkable
 *   P  wedding arch pillar on the path (GAR-007 footprint), blocked
 *   A  wedding arch opening on the path, walkable; the entry position is its centre
 *   M  the couple's plum tree trunk (GAR-008, 3x3 sprite whose bottom-centre tile this is), blocked.
 *      It stands on a grass island ringed by path, opposite the arch (refined-mockups G4).
 *   T  tree footprint (GAR-004, 2x2 sprite drawn one row up), blocked
 *   b  bush (GAR-004), blocked
 *   B  bench (GAR-006, 2x1), blocked
 */
import {
  TILE_SIZE,
  WORLD_TILES_HIGH,
  WORLD_TILES_WIDE,
  type Position,
} from '@contracts/garden-realtime';

export const GARDEN_MAP_ROWS: readonly string[] = [
  '####################################',
  '#..................................#',
  '#......,....b..........b....,......#',
  '#...TT.............................#',
  '#...............===..........TT....#',
  '#........,...=========....,........#',
  '#............=========.............#',
  '#............==.....==.............#',
  '#..============.....=============..#',
  '#..============..M..=============..#',
  '#..============.....=============..#',
  '#............=========BB...........#',
  '#.......b....=========.............#',
  '#....,..........===.......TT.......#',
  '#...............===............,...#',
  '#.........b.....===................#',
  '#...............PAP.....,..........#',
  '####################################',
];

const WALKABLE = new Set(['.', ',', '=', 'A']);
const KNOWN = new Set(['#', '.', ',', '=', 'P', 'A', 'M', 'T', 'b', 'B']);

export interface Tile {
  readonly x: number;
  readonly y: number;
}

export interface GardenMap {
  readonly width: number;
  readonly height: number;
  readonly rows: readonly string[];
  /** walkable[y][x] */
  readonly walkable: readonly (readonly boolean[])[];
  readonly entryTile: Tile;
  readonly entryPosition: Position;
}

export function tileCenter(tile: Tile): Position {
  return { x: tile.x * TILE_SIZE + TILE_SIZE / 2, y: tile.y * TILE_SIZE + TILE_SIZE / 2 };
}

/** BR5.5: tile = (floor(x/32), floor(y/32)). */
export function tileOf(position: Position): Tile {
  return { x: Math.floor(position.x / TILE_SIZE), y: Math.floor(position.y / TILE_SIZE) };
}

export function isWalkable(map: GardenMap, tile: Tile): boolean {
  return map.walkable[tile.y]?.[tile.x] === true;
}

/** Builds and checks a map from rows; throws on a malformed picture (configuration error, fail fast). */
export function parseGardenMap(rows: readonly string[]): GardenMap {
  if (rows.length !== WORLD_TILES_HIGH) {
    throw new Error(`garden map must have ${WORLD_TILES_HIGH} rows, got ${rows.length}`);
  }
  let entry: Tile | null = null;
  const walkable = rows.map((row, y) => {
    const cells = [...row];
    if (cells.length !== WORLD_TILES_WIDE) {
      throw new Error(
        `garden map row ${y} must have ${WORLD_TILES_WIDE} tiles, got ${cells.length}`,
      );
    }
    return cells.map((ch, x) => {
      if (!KNOWN.has(ch)) throw new Error(`unknown map character '${ch}' at ${x},${y}`);
      if (ch === 'A') {
        if (entry) throw new Error('garden map must have exactly one arch opening (A)');
        entry = { x, y };
      }
      return WALKABLE.has(ch);
    });
  });
  if (!entry) throw new Error('garden map has no arch opening (A)');
  const entryTile: Tile = entry;
  return {
    width: WORLD_TILES_WIDE,
    height: WORLD_TILES_HIGH,
    rows,
    walkable,
    entryTile,
    entryPosition: tileCenter(entryTile),
  };
}

export const GARDEN_MAP: GardenMap = parseGardenMap(GARDEN_MAP_ROWS);

/** Every walkable tile reachable from `start` with 4-way steps (used by BR7.1 and BR7.2). */
export function reachableTiles(map: GardenMap, start: Tile): Map<string, number> {
  const distances = new Map<string, number>();
  if (!isWalkable(map, start)) return distances;
  const queue: Tile[] = [start];
  distances.set(tileKey(start), 0);
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head] as Tile;
    const distance = distances.get(tileKey(current)) ?? 0;
    for (const next of neighbours(current)) {
      const key = tileKey(next);
      if (!distances.has(key) && isWalkable(map, next)) {
        distances.set(key, distance + 1);
        queue.push(next);
      }
    }
  }
  return distances;
}

export function tileKey(tile: Tile): string {
  return `${tile.x},${tile.y}`;
}

export function neighbours(tile: Tile): Tile[] {
  return [
    { x: tile.x, y: tile.y - 1 },
    { x: tile.x + 1, y: tile.y },
    { x: tile.x, y: tile.y + 1 },
    { x: tile.x - 1, y: tile.y },
  ];
}
