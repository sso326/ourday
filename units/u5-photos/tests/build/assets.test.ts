// project.md Forbidden and Asset Management Rules: the U5 screen code points only at
// assets the catalog lists as approved (status icons and empty album art).
// Reads the source text, so a picture path written
// straight into the code is caught too.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../../../', import.meta.url));
const clientDir = fileURLToPath(new URL('../../client/', import.meta.url));

interface CatalogEntry {
  readonly id: string;
  readonly path: string;
  readonly status: string;
  readonly files?: readonly string[];
}

const catalog = JSON.parse(readFileSync(join(repoRoot, 'assets/asset-catalog.json'), 'utf8')) as {
  assets: CatalogEntry[];
};

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? sourceFiles(join(dir, entry.name))
      : /\.(tsx?|css)$/.test(entry.name)
        ? [join(dir, entry.name)]
        : [],
  );
}

const sources = sourceFiles(clientDir).map((file) => readFileSync(file, 'utf8'));
const ASSET_ID = /['"]([A-Z]{2,4}-\d{3})['"]/g;
const assetUrlCalls = sources.flatMap((text) =>
  [...text.matchAll(/assetUrl\(\s*([A-Z_]+|['"][^'"]+['"])\s*,\s*['"]([^'"]+)['"]\s*\)/g)].map(
    (m) => ({ id: m[1] ?? '', file: m[2] ?? '' }),
  ),
);

describe('U5 assets', () => {
  it('uses only approved status, action and album art', () => {
    const ids = new Set(sources.flatMap((text) => [...text.matchAll(ASSET_ID)].map((m) => m[1])));
    expect([...ids].sort()).toEqual(['MEM-003', 'UI-001', 'UI-003', 'UI-004']);
    for (const id of ids) expect(catalog.assets.find((a) => a.id === id)?.status).toBe('approved');
  });

  it('every file it asks assetUrl for is a listed approved catalog file', () => {
    expect(assetUrlCalls.length).toBeGreaterThan(0);
    for (const call of assetUrlCalls) {
      const id = call.id === 'STATUS_ICON_ASSET' ? 'UI-001' : call.id.replace(/['"]/g, '');
      const asset = catalog.assets.find(a => a.id === id);
      expect(asset?.status).toBe('approved');
      expect(asset?.files).toContain(call.file);
    }
  });

  it('writes no picture path straight into the code', () => {
    const paths = sources.flatMap((text) => [
      ...text.matchAll(/['"(][^'"()]*\.(png|svg|jpe?g|webp|gif)['")]/g),
    ]);
    const direct = paths
      .map((m) => m[0])
      .filter((p) => !assetUrlCalls.some(call => p === `'${call.file}'` || p === `"${call.file}"`))
      // The multipart filename of the guest's own photo (photo-sheet-store), not an asset.
      .filter((p) => p !== "'photo.jpg'");
    expect(direct).toEqual([]);
  });
});
