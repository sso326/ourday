/**
 * Flower spots (BR1.1-BR1.5). Pure: the server and the guest screen compute the
 * same 360 spots from the shared garden map.
 *
 * - Candidates: '.' tiles that no tall sprite covers (coveredTiles).
 * - Order: integer squared distance to the plum trunk (M), ties by y then x.
 *   The first 360 are the spots, fillOrder 1..360, spotId "t{x}-{y}".
 *   Fewer than 360 candidates is an error: the server does not start (BR1.1).
 * - Kind: (x + 2y) % 3 -> tulip, daisy, freesia, the INT-001 frames 0, 1, 2 (BR1.2),
 *   so two spots side by side or one above the other always differ.
 */
import { err, ok, type Result } from '@contracts/common';
import { GARDEN_MAP, tileKey, type GardenMap, type Tile } from '@contracts/garden-map';
import { FLOWER_SPOT_COUNT } from '@contracts/garden-records-read';

export const FLOWER_KINDS = ['tulip', 'daisy', 'freesia'] as const;
export type FlowerKind = (typeof FLOWER_KINDS)[number];

/** INT-001 frame of each kind (assets/asset-catalog.json). */
export const FLOWER_FRAME: Readonly<Record<FlowerKind, number>> = {
  tulip: 0,
  daisy: 1,
  freesia: 2,
};

/** How many empty spots are shown while choosing (BR1.4). */
export const SHOWN_EMPTY_SPOTS = 24;

export interface FlowerSpot {
  readonly spotId: string;
  readonly tile: Tile;
  /** 1..360, nearest to the plum trunk first. */
  readonly fillOrder: number;
  readonly kind: FlowerKind;
}

export function spotIdOf(tile: Tile): string {
  return `t${tile.x}-${tile.y}`;
}

export function flowerKindAt(tile: Tile): FlowerKind {
  return FLOWER_KINDS[(tile.x + 2 * tile.y) % 3] ?? 'tulip';
}

/** Spot candidates in fill order (all of them, not cut at 360). */
export function spotCandidates(map: GardenMap): Tile[] {
  const covered = new Set(map.coveredTiles.map(tileKey));
  const trunk = map.plumTrunk;
  const candidates: Array<Tile & { d: number }> = [];
  map.rows.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      if (cell !== '.' || covered.has(tileKey({ x, y }))) return;
      candidates.push({ x, y, d: (x - trunk.x) ** 2 + (y - trunk.y) ** 2 });
    });
  });
  candidates.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
  return candidates.map(({ x, y }) => ({ x, y }));
}

/** The 360 flower spots. Errors: NOT_ENOUGH_SPOTS when the map has fewer candidates. */
export function computeFlowerSpots(
  map: GardenMap = GARDEN_MAP,
  count: number = FLOWER_SPOT_COUNT,
): Result<readonly FlowerSpot[]> {
  const candidates = spotCandidates(map);
  if (candidates.length < count) {
    return err(
      'NOT_ENOUGH_SPOTS',
      `the garden map has ${candidates.length} flower spot candidates, ${count} needed`,
    );
  }
  return ok(
    candidates.slice(0, count).map((tile, index) => ({
      spotId: spotIdOf(tile),
      tile,
      fillOrder: index + 1,
      kind: flowerKindAt(tile),
    })),
  );
}

export function indexSpots(spots: readonly FlowerSpot[]): ReadonlyMap<string, FlowerSpot> {
  return new Map(spots.map((s) => [s.spotId, s]));
}

/** The `count` empty spots with the smallest fillOrder (BR1.4). */
export function nearestEmptySpots(
  spots: readonly FlowerSpot[],
  taken: ReadonlySet<string>,
  count: number = SHOWN_EMPTY_SPOTS,
): FlowerSpot[] {
  const result: FlowerSpot[] = [];
  for (const spot of spots) {
    if (result.length >= count) break;
    if (!taken.has(spot.spotId)) result.push(spot);
  }
  return result;
}

/** Stored spot ids that are not among the spots (BR1.5): the server does not start then. */
export function unknownSpotIds(
  spots: readonly FlowerSpot[],
  storedSpotIds: Iterable<string>,
): string[] {
  const known = indexSpots(spots);
  return [...storedSpotIds].filter((id) => !known.has(id));
}

/** Guest-facing planting range, in tiles. Existing persisted spot IDs stay unchanged. */
export const PLANT_RADIUS = 3;

export function nearbyEmptySpots(
  spots: readonly FlowerSpot[],
  taken: ReadonlySet<string>,
  origin: Tile,
): FlowerSpot[] {
  const distance = (spot: FlowerSpot) =>
    (spot.tile.x - origin.x) ** 2 + (spot.tile.y - origin.y) ** 2;
  return spots
    .filter((spot) => !taken.has(spot.spotId) && distance(spot) <= PLANT_RADIUS ** 2)
    .sort((a, b) => distance(a) - distance(b) || a.fillOrder - b.fillOrder)
    .slice(0, SHOWN_EMPTY_SPOTS);
}
