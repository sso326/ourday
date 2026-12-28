import { GARDEN_MAP, type Tile } from '@contracts/garden-map';

const covered = new Set(GARDEN_MAP.coveredTiles.map(({ x, y }) => `${x},${y}`));
const paths: Tile[] = GARDEN_MAP.rows.flatMap((row, y) =>
  [...row].flatMap((ch, x) => ch === '=' && !covered.has(`${x},${y}`) ? [{ x, y }] : []),
);
// Distribute patches along the winding paths rather than filling adjacent tiles first.
paths.sort((a, b) => ((a.x * 37 + a.y * 61) % 127) - ((b.x * 37 + b.y * 61) % 127));

export function celebrationPetalTiles(flowerCount: number): readonly Tile[] {
  return paths.slice(0, Math.min(16, Math.ceil(Math.max(0, flowerCount) / 5) * 2));
}
