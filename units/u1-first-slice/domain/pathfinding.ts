/**
 * Tap-to-walk path finding (BR7.1). 4-way A* over walkable tiles only.
 * If the tapped tile is blocked or unreachable, the goal becomes the closest
 * reachable tile to it.
 */
import {
  isWalkable,
  neighbours,
  reachableTiles,
  tileKey,
  type GardenMap,
  type Tile,
} from './garden-map';

function squaredDistance(a: Tile, b: Tile): number {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}

/** The tile to walk to for a tap on `target`. Null when the start itself is not walkable. */
export function chooseGoal(map: GardenMap, start: Tile, target: Tile): Tile | null {
  const reachable = reachableTiles(map, start);
  if (reachable.size === 0) return null;
  if (isWalkable(map, target) && reachable.has(tileKey(target))) return target;
  let best: Tile | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestSteps = Number.POSITIVE_INFINITY;
  for (const [key, steps] of reachable) {
    const [x, y] = key.split(',').map(Number) as [number, number];
    const candidate = { x, y };
    const distance = squaredDistance(candidate, target);
    if (distance < bestDistance || (distance === bestDistance && steps < bestSteps)) {
      best = candidate;
      bestDistance = distance;
      bestSteps = steps;
    }
  }
  return best;
}

/** A* with the Manhattan heuristic; returns tiles from start to goal inclusive, or [] when none. */
export function aStar(map: GardenMap, start: Tile, goal: Tile): Tile[] {
  if (!isWalkable(map, start) || !isWalkable(map, goal)) return [];
  const startKey = tileKey(start);
  const goalKey = tileKey(goal);
  const open = new Map<string, Tile>([[startKey, start]]);
  const cameFrom = new Map<string, string>();
  const g = new Map<string, number>([[startKey, 0]]);
  const f = new Map<string, number>([
    [startKey, Math.abs(start.x - goal.x) + Math.abs(start.y - goal.y)],
  ]);

  while (open.size > 0) {
    let currentKey = '';
    let current: Tile | null = null;
    let lowest = Number.POSITIVE_INFINITY;
    for (const [key, tile] of open) {
      const score = f.get(key) ?? Number.POSITIVE_INFINITY;
      if (score < lowest) {
        lowest = score;
        currentKey = key;
        current = tile;
      }
    }
    if (!current) break;
    if (currentKey === goalKey) {
      const path: Tile[] = [current];
      let key = currentKey;
      while (cameFrom.has(key)) {
        key = cameFrom.get(key) as string;
        const [x, y] = key.split(',').map(Number) as [number, number];
        path.unshift({ x, y });
      }
      return path;
    }
    open.delete(currentKey);
    for (const next of neighbours(current)) {
      if (!isWalkable(map, next)) continue;
      const nextKey = tileKey(next);
      const tentative = (g.get(currentKey) ?? 0) + 1;
      if (tentative < (g.get(nextKey) ?? Number.POSITIVE_INFINITY)) {
        cameFrom.set(nextKey, currentKey);
        g.set(nextKey, tentative);
        f.set(nextKey, tentative + Math.abs(next.x - goal.x) + Math.abs(next.y - goal.y));
        open.set(nextKey, next);
      }
    }
  }
  return [];
}

/** Path for a tap: tiles from start to the chosen goal, inclusive. */
export function findPath(map: GardenMap, start: Tile, target: Tile): Tile[] {
  const goal = chooseGoal(map, start, target);
  if (!goal) return [];
  return aStar(map, start, goal);
}
