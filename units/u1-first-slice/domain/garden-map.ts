/**
 * The garden map now lives in the shared contracts (shared/contracts/garden-map.ts,
 * U4 functional design [Q4] A) so U1 and U4 read the same picture. This file keeps
 * U1's import path and names unchanged.
 */
export {
  GARDEN_MAP,
  GARDEN_MAP_ROWS,
  isWalkable,
  neighbours,
  parseGardenMap,
  reachableTiles,
  tileCenter,
  tileKey,
  tileOf,
  type GardenMap,
  type Tile,
} from '@contracts/garden-map';
