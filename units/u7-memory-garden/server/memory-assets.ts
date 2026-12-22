/**
 * The catalog entries U7 may use (rules.md BR3.3; project.md Forbidden): approved AND with
 * `memory` in their usage. U1's catalog parse drops `usage`, so U7 reads the raw catalog JSON
 * itself (apps/web hands it over). An entry missing either is never used, whatever the picture
 * table says; a catalog whose shape is wrong gives no entries (the screen then shows text
 * only).
 */
import { z } from 'zod';

export interface MemoryAsset {
  readonly id: string;
  /** Catalog path, e.g. `assets/editorial/memory/mem-002.svg` or a folder ending in `/`. */
  readonly path: string;
  readonly files?: readonly string[];
}

const catalogShape = z.object({
  assets: z.array(
    z
      .object({
        id: z.string(),
        path: z.string(),
        status: z.string(),
        usage: z.array(z.string()).optional(),
        files: z.array(z.string()).optional(),
      })
      .loose(),
  ),
});

export function memoryAssetsOf(catalogJson: unknown): MemoryAsset[] {
  const parsed = catalogShape.safeParse(catalogJson);
  if (!parsed.success) return [];
  return parsed.data.assets
    .filter((a) => a.status === 'approved' && (a.usage ?? []).includes('memory'))
    .map((a) =>
      a.files ? { id: a.id, path: a.path, files: a.files } : { id: a.id, path: a.path },
    );
}

/** The URL of a memory asset (or one listed file of a folder entry), or null. */
export function memoryAssetUrl(
  assets: readonly MemoryAsset[],
  id: string,
  file?: string,
): string | null {
  const asset = assets.find((a) => a.id === id);
  if (!asset) return null;
  const folder = asset.path.endsWith('/');
  if (file === undefined) return folder ? null : `/${asset.path}`;
  if (!folder || !/^[A-Za-z0-9._-]+$/.test(file) || file === '.' || file === '..') return null;
  if (asset.files !== undefined && !asset.files.includes(file)) return null;
  return `/${asset.path}${file}`;
}
