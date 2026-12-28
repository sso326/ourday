import { resolve } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

const root = resolve('assets/pixel');
const files = [
  ['garden/wedding-ornaments/flower-planter.png', 32, 26],
  ['garden/wedding-ornaments/garden-lantern.png', 16, 58],
  ['garden/wedding-ornaments/photo-backdrop.png', 96, 90],
  ['garden/wedding-ornaments/photo-table.png', 64, 56],
  ...['portal', 'album', 'letter', 'fountain', 'photo'].map(name => [`interactions/minimap/${name}.png`, 16, 16] as const),
] as const;

describe('native pixel assets', () => {
  it.each(files)('%s retains its footprint, crisp alpha and a coherent export palette', async (file, width, height) => {
    const { data, info } = await sharp(resolve(root, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([width, height]);
    const colors = new Set<string>();
    let transparent = false;
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      expect(alpha === 0 || alpha === 255).toBe(true);
      if (alpha === 255) colors.add(data.subarray(i, i + 3).toString('hex'));
      else transparent = true;
    }
    expect(transparent).toBe(true);
    expect(colors.size).toBeGreaterThan(3);
    expect(colors.size).toBeLessThanOrEqual(40);
  });
});
