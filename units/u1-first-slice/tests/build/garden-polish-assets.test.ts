import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { FLOWER_STYLES } from '@contracts/flower-style';
import { REPO_ROOT } from '../support/test-catalog';
const path = (p: string) => join(REPO_ROOT, p);
describe('garden polish pixel sheets', () => {
  it('retains the three original resting designs and has three complete breeze rows', async () => {
    const original = await sharp(path('assets/pixel/interactions/flowers/guest-flowers.png')).ensureAlpha().raw().toBuffer();
    const selection = path('assets/pixel/interactions/flowers/guest-flower-selection.png');
    const meta = await sharp(selection).metadata();
    expect([meta.width, meta.height]).toEqual([FLOWER_STYLES.length * 32, 96]);
    const legacy = await sharp(selection).extract({ left: 0, top: 0, width: 96, height: 32 }).ensureAlpha().raw().toBuffer();
    expect(legacy.equals(original)).toBe(true);
    for (let i = 0; i < FLOWER_STYLES.length; i++) {
      for (let row = 0; row < 3; row++) {
        const bytes = await sharp(selection).extract({left:i*32,top:row*32,width:32,height:32}).ensureAlpha().raw().toBuffer();
        const alpha = bytes.filter((_, index) => index % 4 === 3);
        expect(alpha.some(a => a === 255)).toBe(true);
        expect(alpha.every(a => a === 0 || a === 255)).toBe(true);
      }
    }
  });
  it('ships the original 64x48 transparent two-tile memory bench', async () => {
    const bytes = await readFile(path('assets/pixel/garden/memory-walk/memory-bench.png'));
    const metadata = await sharp(bytes).metadata();
    expect([metadata.width,metadata.height,metadata.hasAlpha]).toEqual([64,48,true]);
  });
});
