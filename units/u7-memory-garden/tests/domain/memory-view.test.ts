// rules.md BR3.1 to BR3.3: what the Memory Garden screen draws, by mode and picture table.
import { describe, expect, it } from 'vitest';
import { GARDEN_MAP } from '@contracts/garden-map';
import {
  memoryView,
  NOTHING,
  pathPetalFrame,
  pathPetalTiles,
  PLUM_TRUNK_TILE,
  type MemoryArtSlots,
} from '../../domain/memory-view';

const FULL: MemoryArtSlots = {
  bloom: { asset: 'GAR-009', frame: 2, size: { width: 96, height: 96 } },
  pathPetals: { asset: 'GAR-010', file: 'plum-petals-path.png', frameSize: 32, frames: 4 },
  bannerOrnament: { asset: 'MEM-001' },
  farewell: { asset: 'MEM-002' },
};
const EMPTY: MemoryArtSlots = {
  bloom: null,
  pathPetals: null,
  bannerOrnament: null,
  farewell: null,
};
const all = () => true;

describe('memoryView', () => {
  it('draws nothing outside memory', () => {
    expect(memoryView('normal', FULL, all)).toBe(NOTHING);
    expect(memoryView('festival', FULL, all)).toBe(NOTHING);
  });

  it('in memory with every slot approved: banner, ornament, bloom and a petal per path tile', () => {
    const view = memoryView('memory', FULL, all);
    expect(view.banner).toBe(true);
    expect(view.ornament).toEqual({ asset: 'MEM-001' });
    expect(view.bloom?.frame).toBe(2);
    expect(view.pathPetals?.sprites).toHaveLength(pathPetalTiles().length);
    expect(view.pathPetals?.sprites[0]?.key).toMatch(/^petal:\d+,\d+$/);
  });

  it('with an empty table: the text banner only (before both people approve)', () => {
    expect(memoryView('memory', EMPTY, all)).toEqual({
      banner: true,
      ornament: null,
      bloom: null,
      pathPetals: null,
    });
  });

  it('leaves out a slot whose asset is not approved for memory, even if the table names it', () => {
    const view = memoryView('memory', FULL, (id) => id === 'GAR-009');
    expect(view.bloom).not.toBeNull();
    expect(view.ornament).toBeNull();
    expect(view.pathPetals).toBeNull();
  });

  it('does not draw a path sheet whose frames are not one tile (32 px)', () => {
    const odd: MemoryArtSlots = {
      ...FULL,
      pathPetals: { asset: 'GAR-010', file: 'plum-petals-falling.png', frameSize: 16, frames: 4 },
    };
    expect(memoryView('memory', odd, all).pathPetals).toBeNull();
  });
});

describe('path tiles and frames', () => {
  it('are path tiles of the shared map, none hidden by a tall sprite', () => {
    const tiles = pathPetalTiles();
    expect(tiles.length).toBeGreaterThan(10);
    for (const tile of tiles) expect(GARDEN_MAP.rows[tile.y]?.[tile.x]).toBe('=');
    const covered = new Set(GARDEN_MAP.coveredTiles.map((t) => `${t.x},${t.y}`));
    expect(tiles.some((t) => covered.has(`${t.x},${t.y}`))).toBe(false);
  });

  it('gives each tile the same frame every time, within the sheet', () => {
    for (const tile of pathPetalTiles().slice(0, 20)) {
      const frame = pathPetalFrame(tile, 4);
      expect(frame).toBe(pathPetalFrame(tile, 4));
      expect(frame).toBeGreaterThanOrEqual(0);
      expect(frame).toBeLessThan(4);
    }
  });

  it('puts the bloom on the shared map plum trunk', () => {
    expect(PLUM_TRUNK_TILE).toEqual(GARDEN_MAP.plumTrunk);
  });
});
