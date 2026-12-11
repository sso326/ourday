/**
 * Which frame of the approved garden sheets each map tile uses.
 * GAR-002 path autotile (5 x 3): row 0 NW N NE inner-NW inner-NE; row 1 W C E inner-SW inner-SE;
 * row 2 SW S SE C2 C3. GAR-005 fence autotile: index = bitmask N=1, E=2, S=4, W=8.
 */
import type { Position } from '@contracts/garden-realtime';
import { tileOf, type GardenMap } from '../../domain/garden-map';

const PATH_CHARS = new Set(['=', 'P', 'A']);

export const PATH_FRAMES = {
  NW: 0,
  N: 1,
  NE: 2,
  innerNW: 3,
  innerNE: 4,
  W: 5,
  C: 6,
  E: 7,
  innerSW: 8,
  innerSE: 9,
  SW: 10,
  S: 11,
  SE: 12,
  C2: 13,
  C3: 14,
} as const;

function charAt(map: GardenMap, x: number, y: number): string {
  return map.rows[y]?.[x] ?? '#';
}

/** Small stable hash so variants look scattered but never change between loads. */
export function tileHash(x: number, y: number): number {
  return Math.abs((x * 73856093) ^ (y * 19349663)) % 1000;
}

export function isPathTile(map: GardenMap, x: number, y: number): boolean {
  return PATH_CHARS.has(charAt(map, x, y));
}

export type ShadowGround = 'grass' | 'path';

/** CHR-007 mask file for each ground, baked in that ground's shadow tone (DESIGN.md Shadows, F10). */
export const SHADOW_FILES: Readonly<Record<ShadowGround, string>> = {
  grass: 'avatar-shadow-grass.png',
  path: 'avatar-shadow-path.png',
};

/** Which shadow mask an avatar standing at this world position needs (the tile under its feet). */
export function shadowGround(map: GardenMap, position: Position): ShadowGround {
  const tile = tileOf({ x: Math.round(position.x), y: Math.round(position.y) });
  return isPathTile(map, tile.x, tile.y) ? 'path' : 'grass';
}

export function pathFrame(map: GardenMap, x: number, y: number): number {
  const p = (dx: number, dy: number) => isPathTile(map, x + dx, y + dy);
  const n = !p(0, -1);
  const s = !p(0, 1);
  const w = !p(-1, 0);
  const e = !p(1, 0);
  if (n && w) return PATH_FRAMES.NW;
  if (n && e) return PATH_FRAMES.NE;
  if (s && w) return PATH_FRAMES.SW;
  if (s && e) return PATH_FRAMES.SE;
  if (n) return PATH_FRAMES.N;
  if (s) return PATH_FRAMES.S;
  if (w) return PATH_FRAMES.W;
  if (e) return PATH_FRAMES.E;
  if (!p(-1, -1)) return PATH_FRAMES.innerNW;
  if (!p(1, -1)) return PATH_FRAMES.innerNE;
  if (!p(-1, 1)) return PATH_FRAMES.innerSW;
  if (!p(1, 1)) return PATH_FRAMES.innerSE;
  const h = tileHash(x, y) % 10;
  return h === 0 ? PATH_FRAMES.C2 : h === 1 ? PATH_FRAMES.C3 : PATH_FRAMES.C;
}

export function fenceFrame(map: GardenMap, x: number, y: number): number {
  const f = (dx: number, dy: number) =>
    charAt(map, x + dx, y + dy) === '#' && map.rows[y + dy]?.[x + dx] !== undefined;
  return (f(0, -1) ? 1 : 0) | (f(1, 0) ? 2 : 0) | (f(0, 1) ? 4 : 0) | (f(-1, 0) ? 8 : 0);
}

export const BUSH_FRAMES = ['bush-round', 'bush-rose', 'bush-butter', 'shrub-small'] as const;
export const TREE_FRAMES = ['tree-round', 'tree-blossom'] as const;
