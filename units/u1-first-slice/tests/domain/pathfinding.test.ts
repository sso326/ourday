import { describe, expect, it } from 'vitest';
import { GARDEN_MAP, isWalkable, parseGardenMap, type Tile } from '../../domain/garden-map';
import { chooseGoal, findPath } from '../../domain/pathfinding';

function isConnected4Way(path: Tile[]): boolean {
  return path.every(
    (t, i) => i === 0 || Math.abs(t.x - path[i - 1]!.x) + Math.abs(t.y - path[i - 1]!.y) === 1,
  );
}

describe('BR7.1 findPath', () => {
  it('walks a straight line along the path', () => {
    const path = findPath(GARDEN_MAP, { x: 17, y: 15 }, { x: 17, y: 11 });
    expect(path).toEqual([
      { x: 17, y: 15 },
      { x: 17, y: 14 },
      { x: 17, y: 13 },
      { x: 17, y: 12 },
      { x: 17, y: 11 },
    ]);
  });

  it('goes around the fence and pillars, only over walkable tiles', () => {
    const path = findPath(GARDEN_MAP, { x: 17, y: 16 }, { x: 15, y: 16 });
    expect(path[0]).toEqual({ x: 17, y: 16 });
    expect(path.at(-1)).toEqual({ x: 15, y: 16 });
    expect(path.every((t) => isWalkable(GARDEN_MAP, t))).toBe(true);
    expect(isConnected4Way(path)).toBe(true);
    expect(path.length).toBe(5); // up, left, left, down around the pillar
  });

  it('walks to the closest reachable tile when a blocked tile is tapped', () => {
    const path = findPath(GARDEN_MAP, { x: 17, y: 15 }, { x: 17, y: 17 }); // fence under the arch
    expect(path.at(-1)).toEqual({ x: 17, y: 16 });
  });

  it('stops at the closest reachable tile when the target is an unreachable island', () => {
    const rows = [...GARDEN_MAP.rows];
    // Wall off the top-left corner tile (1,1) with bushes.
    rows[1] = `#.b${rows[1]!.slice(3)}`;
    rows[2] = `#b${rows[2]!.slice(2)}`;
    const walled = parseGardenMap(rows);
    const goal = chooseGoal(walled, walled.entryTile, { x: 1, y: 1 });
    expect(goal).not.toEqual({ x: 1, y: 1 });
    expect(goal && isWalkable(walled, goal)).toBe(true);
    const path = findPath(walled, walled.entryTile, { x: 1, y: 1 });
    expect(path.at(-1)).toEqual(goal);
  });

  it('returns just the start when the start is tapped', () => {
    expect(findPath(GARDEN_MAP, { x: 5, y: 5 }, { x: 5, y: 5 })).toEqual([{ x: 5, y: 5 }]);
  });

  it('returns no path from a blocked start', () => {
    expect(findPath(GARDEN_MAP, { x: 0, y: 0 }, { x: 5, y: 5 })).toEqual([]);
  });
});
