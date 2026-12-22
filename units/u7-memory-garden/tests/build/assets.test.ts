// Only approved assets for Memory Garden (project.md Forbidden; team.md Code Style; rules.md
// BR3.3): every id in the picture table is approved AND lists `memory` in its usage (an empty
// slot passes), every file named for a folder entry is listed by the catalog, and no U7 code
// outside the table names an asset id.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MEMORY_ART, memoryArtAssetIds } from '../../client/memory-art-slots';
import { memoryAssetsOf } from '../../server/memory-assets';

const repoRoot = fileURLToPath(new URL('../../../../', import.meta.url));
const unitRoot = fileURLToPath(new URL('../../', import.meta.url));

interface CatalogEntry {
  id: string;
  status: string;
  path: string;
  usage?: string[];
  files?: string[];
}
const catalogJson: unknown = JSON.parse(
  readFileSync(join(repoRoot, 'assets/asset-catalog.json'), 'utf8'),
);
const catalog = (catalogJson as { assets: CatalogEntry[] }).assets;
const byId = new Map(catalog.map((a) => [a.id, a]));
const forMemory = (id: string) => {
  const entry = byId.get(id);
  return entry?.status === 'approved' && (entry.usage ?? []).includes('memory');
};

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx?|css)$/.test(name) ? [path] : [];
  });
}

const MAY_NAME_IDS = new Set(['client/memory-art-slots.ts']);

describe('U7 assets', () => {
  it('every id in the real picture table is approved with usage memory (empty slots pass)', () => {
    expect(memoryArtAssetIds(MEMORY_ART).filter((id) => !forMemory(id))).toEqual([]);
  });

  it('every file named for a folder entry is listed by the catalog; single files name none', () => {
    const named = [
      MEMORY_ART.pathPetals,
      MEMORY_ART.bannerOrnament,
      MEMORY_ART.farewell,
      MEMORY_ART.bloom,
      MEMORY_ART.bride,
      MEMORY_ART.groom,
    ].filter((slot) => slot !== null);
    for (const slot of named) {
      const entry = byId.get(slot.asset);
      const file = 'file' in slot ? slot.file : undefined;
      if (entry?.path.endsWith('/')) expect(entry.files ?? []).toContain(file);
      else expect(file).toBeUndefined();
    }
  });

  it('every slot is filled, and each picture file exists', () => {
    for (const [slot, art] of Object.entries(MEMORY_ART)) {
      expect(art, slot).not.toBeNull();
      const file = art && 'file' in art ? art.file : '';
      expect(existsSync(join(repoRoot, byId.get(art?.asset ?? '')?.path ?? '', file)), slot).toBe(
        true,
      );
    }
  });

  it('the server takes only approved entries with usage memory for the farewell picture', () => {
    const ids = memoryAssetsOf(catalogJson).map((a) => a.id);
    expect(ids.filter((id) => !forMemory(id))).toEqual([]);
    expect(memoryAssetsOf({ nope: true })).toEqual([]);
    expect(
      memoryAssetsOf({
        assets: [
          { id: 'A', path: 'a.png', status: 'approved', usage: ['memory'] },
          { id: 'B', path: 'b.png', status: 'approved', usage: ['garden'] },
          { id: 'C', path: 'c.png', status: 'draft', usage: ['memory'] },
        ],
      }).map((a) => a.id),
    ).toEqual(['A']);
  });

  it('no U7 code outside the table names a catalog asset id in a string', () => {
    const ids = new Set(catalog.map((a) => a.id));
    const offending: string[] = [];
    for (const dir of ['client', 'domain', 'server']) {
      for (const file of sourceFiles(join(unitRoot, dir))) {
        const key = relative(unitRoot, file).split('\\').join('/');
        if (MAY_NAME_IDS.has(key)) continue;
        const text = readFileSync(file, 'utf8');
        for (const match of text.matchAll(/['"`]([A-Z]{2,4}-\d{3})['"`]/g)) {
          if (match[1] && ids.has(match[1])) offending.push(`${key}: ${match[1]}`);
        }
      }
    }
    expect(offending).toEqual([]);
  });
});
