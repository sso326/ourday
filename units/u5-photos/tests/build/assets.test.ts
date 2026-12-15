// project.md Forbidden and Asset Management Rules: the U5 screen code points only at
// assets the catalog lists as approved, and that is UI-001 only (the photo button has
// no icon; functional design [Q4] C). Reads the source text, so a picture path written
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
  it('names only the asset id UI-001, which the catalog lists as approved', () => {
    const ids = new Set(sources.flatMap((text) => [...text.matchAll(ASSET_ID)].map((m) => m[1])));
    expect([...ids]).toEqual(['UI-001']);
    expect(catalog.assets.find((a) => a.id === 'UI-001')?.status).toBe('approved');
  });

  it('every file it asks assetUrl for is a file UI-001 lists', () => {
    const listed = catalog.assets.find((a) => a.id === 'UI-001')?.files ?? [];
    expect(assetUrlCalls.length).toBeGreaterThan(0);
    for (const call of assetUrlCalls) {
      expect(call.id).toBe('STATUS_ICON_ASSET');
      expect(listed).toContain(call.file);
    }
  });

  it('writes no picture path straight into the code', () => {
    const paths = sources.flatMap((text) => [
      ...text.matchAll(/['"(][^'"()]*\.(png|svg|jpe?g|webp|gif)['")]/g),
    ]);
    const direct = paths
      .map((m) => m[0])
      .filter((p) => !/^['"](status-success|status-warning|status-error|restart)\.svg['"]$/.test(p))
      // The multipart filename of the guest's own photo (photo-sheet-store), not an asset.
      .filter((p) => p !== "'photo.jpg'");
    expect(direct).toEqual([]);
  });
});
