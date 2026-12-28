import { describe, expect, it } from 'vitest';
import { GARDEN_MAP } from '@contracts/garden-map';
import { celebrationPetalTiles } from '../../client/celebration-petals';

describe('participation petals', () => {
  it('grows in stable steps on uncovered paths, with a bounded maximum', () => {
    expect(celebrationPetalTiles(0)).toEqual([]);
    expect(celebrationPetalTiles(1)).toHaveLength(2);
    expect(celebrationPetalTiles(6).slice(0, 2)).toEqual(celebrationPetalTiles(1));
    const full = celebrationPetalTiles(500);
    expect(full).toHaveLength(16);
    for (const tile of full) {
      expect(GARDEN_MAP.rows[tile.y]?.[tile.x]).toBe('=');
      expect(GARDEN_MAP.coveredTiles).not.toContainEqual(tile);
    }
  });
});
