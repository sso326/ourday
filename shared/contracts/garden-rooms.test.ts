import { describe, expect, it } from 'vitest';
import { GARDEN_MAP, isWalkable, reachableTiles, tileOf } from './garden-map';
import { GARDEN_ROOMS, MEMORY_GALLERY_POINT, MEMORY_LETTERS_POINT, GARDEN_FOUNTAIN_POINT, MEMORY_PHOTO_POINT, nearGardenFountain, MEMORY_WALK_MAP, nearRoomPortal, roomMap, roomPortal } from './garden-rooms';

import { TILE_SIZE } from './garden-realtime';

describe('connected spaces', () => {
  it('keeps the original map and has a traversable second map with a portal and gallery', () => {
    expect(roomMap('garden')).toBe(GARDEN_MAP);
    expect(roomPortal('garden')).not.toEqual(GARDEN_MAP.entryPosition);
    expect(nearRoomPortal('garden', GARDEN_MAP.entryPosition)).toBe(false);
    expect(isWalkable(GARDEN_MAP, tileOf(roomPortal('garden')))).toBe(true);
    expect(MEMORY_WALK_MAP.rows).not.toEqual(GARDEN_MAP.rows);
    for (const room of GARDEN_ROOMS) {
      const map = roomMap(room);
      const reachable = reachableTiles(map, map.entryTile);
      expect(reachable.size).toBe(map.walkable.flat().filter(Boolean).length);
      expect(nearRoomPortal(room, roomPortal(room))).toBe(true);
      expect(nearRoomPortal(room, { x: 10, y: 10 })).toBe(false);
    }
    for (const point of [MEMORY_GALLERY_POINT, MEMORY_LETTERS_POINT]) expect(isWalkable(MEMORY_WALK_MAP, tileOf(point))).toBe(true);
  });
  it('spaces the two destinations and central photo zone along the reachable loop', () => {
    const points = [MEMORY_GALLERY_POINT, MEMORY_LETTERS_POINT, MEMORY_PHOTO_POINT];
    const reachable = reachableTiles(MEMORY_WALK_MAP, MEMORY_WALK_MAP.entryTile);
    for (const [i, point] of points.entries()) {
      const tile = tileOf(point);
      expect(isWalkable(MEMORY_WALK_MAP, tile)).toBe(true);
      expect(reachable.has(`${tile.x},${tile.y}`)).toBe(true);
      for (const other of points.slice(i + 1)) {
        expect(Math.hypot(point.x - other.x, point.y - other.y)).toBeGreaterThanOrEqual(6 * TILE_SIZE);
      }
    }
  });

  it('arrives one tile from the fountain, so its celebration stays near the camera', () => {
    const fountain = tileOf(GARDEN_FOUNTAIN_POINT);
    expect(isWalkable(GARDEN_MAP, fountain)).toBe(true);
    // The 80x60 prop sits across the three path rows; no flower plot is reallocated.
    for (let dy = -2; dy <= 0; dy++) for (let dx = -1; dx <= 1; dx++)
      expect(GARDEN_MAP.rows[fountain.y + dy]?.[fountain.x + dx]).toBe('=');
    expect(reachableTiles(GARDEN_MAP, GARDEN_MAP.entryTile).has(`${fountain.x},${fountain.y}`)).toBe(true);
    expect(nearGardenFountain(GARDEN_FOUNTAIN_POINT)).toBe(true);
    expect(nearGardenFountain({ x: GARDEN_FOUNTAIN_POINT.x - TILE_SIZE, y: GARDEN_FOUNTAIN_POINT.y })).toBe(true);
    expect(nearGardenFountain({ x: GARDEN_FOUNTAIN_POINT.x - TILE_SIZE * 2, y: GARDEN_FOUNTAIN_POINT.y })).toBe(false);
  });
});
