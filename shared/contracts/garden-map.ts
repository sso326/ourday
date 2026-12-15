/**
 * Shared garden map (entities.md GardenMap; moved from U1 by U4 functional design [Q4] A).
 * U1 reads it for walking and drawing, U4 for the 360 flower spots (U4 BR1.1, BR1.5).
 * A PR that edits the picture also runs the flower spot tests (U4 BR1.1, BR1.5) and
 * U1's connectivity tests (U1 BR7.2).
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
 *
 * Tall sprites hide the tiles drawn behind them (`coveredTiles`): the plum tree covers the
 * two rows above its trunk and the tiles beside it, a tree covers the row right above its
 * footprint, the arch covers the two rows above its pillars. U1's garden view places the
 * sprites by the same rule (units/u1-first-slice/client/garden/garden-scene.ts).
 *
 * Changing this folder needs a review by the other person (team.md Way of Working).
 */
import { TILE_SIZE, WORLD_TILES_HIGH, WORLD_TILES_WIDE, type Position } from './garden-realtime';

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
  /** The plum tree trunk (M), the reference point of the flower spot order (U4 BR1.1). */
  readonly plumTrunk: Tile;
  /** Tiles hidden behind tall sprites, row by row (y, then x), each once. */
  readonly coveredTiles: readonly Tile[];
}

/**
 * Where each tall sprite is drawn, in tiles from its anchor tile. The anchor is the
 * first footprint character met left to right; footprint tiles are blocked, not covered.
 */
const TALL_SPRITES: readonly {
  readonly isAnchor: (cells: readonly string[], x: number) => boolean;
  readonly footprint: ReadonlySet<string>;
  readonly dx: number;
  readonly dy: number;
  readonly width: number;
  readonly height: number;
}[] = [
  // GAR-008 plum tree: 3 x 3, trunk on the bottom-centre tile.
  {
    isAnchor: (c, x) => c[x] === 'M',
    footprint: new Set(['M']),
    dx: -1,
    dy: -2,
    width: 3,
    height: 3,
  },
  // GAR-004 tree: 2 x 2, the bottom row is the footprint.
  {
    isAnchor: (c, x) => c[x] === 'T' && c[x - 1] !== 'T',
    footprint: new Set(['T']),
    dx: 0,
    dy: -1,
    width: 2,
    height: 2,
  },
  // GAR-007 arch: 3 x 3 on its two pillars and the opening between them.
  {
    isAnchor: (c, x) => c[x] === 'P' && c[x + 2] === 'P',
    footprint: new Set(['P', 'A']),
    dx: 0,
    dy: -2,
    width: 3,
    height: 3,
  },
];

export function tileCenter(tile: Tile): Position {
  return { x: tile.x * TILE_SIZE + TILE_SIZE / 2, y: tile.y * TILE_SIZE + TILE_SIZE / 2 };
}

/** U1 BR5.5: tile = (floor(x/32), floor(y/32)). */
export function tileOf(position: Position): Tile {
  return { x: Math.floor(position.x / TILE_SIZE), y: Math.floor(position.y / TILE_SIZE) };
}

export function isWalkable(map: GardenMap, tile: Tile): boolean {
  return map.walkable[tile.y]?.[tile.x] === true;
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

/** Finds the single tile holding `ch`; throws when there is none or more than one. */
function singleTile(grid: readonly (readonly string[])[], ch: string, what: string): Tile {
  const found: Tile[] = [];
  grid.forEach((cells, y) => cells.forEach((c, x) => c === ch && found.push({ x, y })));
  const [tile] = found;
  if (found.length !== 1 || !tile) {
    throw new Error(`garden map must have exactly one ${what} (${ch}), got ${found.length}`);
  }
  return tile;
}

function computeCoveredTiles(grid: readonly (readonly string[])[]): Tile[] {
  const covered = new Map<string, Tile>();
  grid.forEach((cells, y) =>
    cells.forEach((_, x) => {
      for (const sprite of TALL_SPRITES) {
        if (!sprite.isAnchor(cells, x)) continue;
        for (let ty = y + sprite.dy; ty < y + sprite.dy + sprite.height; ty += 1)
          for (let tx = x + sprite.dx; tx < x + sprite.dx + sprite.width; tx += 1) {
            const ch = grid[ty]?.[tx];
            if (ch === undefined || sprite.footprint.has(ch)) continue;
            covered.set(tileKey({ x: tx, y: ty }), { x: tx, y: ty });
          }
      }
    }),
  );
  return [...covered.values()].sort((a, b) => a.y - b.y || a.x - b.x);
}

/** Builds and checks a map from rows; throws on a malformed picture (configuration error, fail fast). */
export function parseGardenMap(rows: readonly string[]): GardenMap {
  if (rows.length !== WORLD_TILES_HIGH) {
    throw new Error(`garden map must have ${WORLD_TILES_HIGH} rows, got ${rows.length}`);
  }
  const grid = rows.map((row, y) => {
    const cells = [...row];
    if (cells.length !== WORLD_TILES_WIDE) {
      throw new Error(
        `garden map row ${y} must have ${WORLD_TILES_WIDE} tiles, got ${cells.length}`,
      );
    }
    cells.forEach((ch, x) => {
      if (!KNOWN.has(ch)) throw new Error(`unknown map character '${ch}' at ${x},${y}`);
    });
    return cells;
  });
  const entryTile = singleTile(grid, 'A', 'arch opening');
  const plumTrunk = singleTile(grid, 'M', 'plum tree trunk');
  return {
    width: WORLD_TILES_WIDE,
    height: WORLD_TILES_HIGH,
    rows,
    walkable: grid.map((cells) => cells.map((ch) => WALKABLE.has(ch))),
    entryTile,
    entryPosition: tileCenter(entryTile),
    plumTrunk,
    coveredTiles: computeCoveredTiles(grid),
  };
}

export const GARDEN_MAP: GardenMap = parseGardenMap(GARDEN_MAP_ROWS);

/** Every walkable tile reachable from `start` with 4-way steps (U1 BR7.1 and BR7.2). */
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
