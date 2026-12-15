// BR1.1, BR1.2, BR1.4, BR1.5 on the shared garden map.
import { describe, expect, it } from 'vitest';
import { GARDEN_MAP, GARDEN_MAP_ROWS, parseGardenMap, tileKey } from '@contracts/garden-map';
import {
  computeFlowerSpots,
  flowerKindAt,
  FLOWER_FRAME,
  indexSpots,
  nearestEmptySpots,
  spotCandidates,
  unknownSpotIds,
} from '../../domain/flower-spots';

function spots() {
  const r = computeFlowerSpots();
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
}

describe('flower spots (BR1.1)', () => {
  it('finds 380 candidates on the shared map and keeps the nearest 360', () => {
    expect(spotCandidates(GARDEN_MAP)).toHaveLength(380);
    const all = spots();
    expect(all).toHaveLength(360);
    expect(all.map((s) => s.fillOrder)).toEqual(Array.from({ length: 360 }, (_, i) => i + 1));
    expect(new Set(all.map((s) => s.spotId)).size).toBe(360);
  });

  it('starts next to the plum trunk and names spots t{x}-{y}', () => {
    expect(
      spots()
        .slice(0, 5)
        .map((s) => s.spotId),
    ).toEqual(['t17-10', 't16-10', 't18-10', 't15-9', 't19-9']);
    expect(spots()[0]?.tile).toEqual({ x: 17, y: 10 });
  });

  it('breaks distance ties by y, then x', () => {
    const all = spots();
    const order = (id: string) => all.findIndex((s) => s.spotId === id);
    // t15-9 and t19-9 (distance 4), then t15-8 and t19-8 above t15-10 and t19-10 (distance 5).
    expect(order('t15-9')).toBeLessThan(order('t19-9'));
    expect(order('t15-8')).toBeLessThan(order('t19-8'));
    expect(order('t19-8')).toBeLessThan(order('t15-10'));
    // The 360th and 361st candidates share distance 292: t1-15 is in, t33-15 is out.
    expect(all[359]?.spotId).toBe('t1-15');
    expect(all.some((s) => s.spotId === 't33-15')).toBe(false);
  });

  it('never uses a tile a tall sprite covers, or a tile that is not grass', () => {
    const covered = new Set(GARDEN_MAP.coveredTiles.map(tileKey));
    for (const spot of spots()) {
      expect(covered.has(tileKey(spot.tile))).toBe(false);
      expect(GARDEN_MAP.rows[spot.tile.y]?.[spot.tile.x]).toBe('.');
    }
    expect(spots().some((s) => s.spotId === 't17-8')).toBe(false);
  });

  it('fails when the map has fewer than 360 candidates (the server does not start)', () => {
    // Turn 21 grass tiles into flower beds: 359 candidates left.
    let left = 21;
    const rows = GARDEN_MAP_ROWS.map((row, y) =>
      y === 1
        ? [...row]
            .map((c) => {
              if (c === '.' && left > 0) {
                left -= 1;
                return ',';
              }
              return c;
            })
            .join('')
        : row,
    );
    const smaller = parseGardenMap(rows);
    expect(spotCandidates(smaller)).toHaveLength(359);
    expect(computeFlowerSpots(smaller)).toMatchObject({
      ok: false,
      error: { code: 'NOT_ENOUGH_SPOTS' },
    });
  });
});

describe('flower kinds (BR1.2)', () => {
  it('gives side-by-side and stacked spots different kinds', () => {
    const byId = indexSpots(spots());
    for (const spot of spots()) {
      const right = byId.get(`t${spot.tile.x + 1}-${spot.tile.y}`);
      const below = byId.get(`t${spot.tile.x}-${spot.tile.y + 1}`);
      if (right) expect(right.kind).not.toBe(spot.kind);
      if (below) expect(below.kind).not.toBe(spot.kind);
    }
  });

  it('maps (x + 2y) % 3 to tulip, daisy, freesia, the INT-001 frames 0, 1, 2', () => {
    expect(flowerKindAt({ x: 0, y: 0 })).toBe('tulip');
    expect(flowerKindAt({ x: 1, y: 0 })).toBe('daisy');
    expect(flowerKindAt({ x: 0, y: 1 })).toBe('freesia');
    expect(FLOWER_FRAME).toEqual({ tulip: 0, daisy: 1, freesia: 2 });
  });
});

describe('empty spots shown while choosing (BR1.4)', () => {
  it('offers the 24 empty spots with the smallest fill order', () => {
    const all = spots();
    const taken = new Set(['t17-10', 't18-10', 't15-9']);
    const offered = nearestEmptySpots(all, taken);
    expect(offered).toHaveLength(24);
    expect(offered[0]?.spotId).toBe('t16-10');
    expect(offered.some((s) => taken.has(s.spotId))).toBe(false);
  });

  it('offers fewer when fewer are empty, and none when full', () => {
    const all = spots();
    const taken = new Set(all.slice(0, 350).map((s) => s.spotId));
    expect(nearestEmptySpots(all, taken)).toHaveLength(10);
    expect(nearestEmptySpots(all, new Set(all.map((s) => s.spotId)))).toEqual([]);
  });
});

describe('stored spots check (BR1.5)', () => {
  it('reports stored spot ids that are not among the 360', () => {
    expect(unknownSpotIds(spots(), ['t17-10', 't33-15', 'nonsense'])).toEqual([
      't33-15',
      'nonsense',
    ]);
    expect(unknownSpotIds(spots(), [])).toEqual([]);
  });
});
