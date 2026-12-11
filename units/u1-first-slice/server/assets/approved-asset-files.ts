/**
 * Which asset files may ship (FR13.1): only catalog entries with `status: approved`,
 * only paths inside `assets/`. Files on disk that the catalog does not list are
 * never copied; a multi-file entry ships exactly the files it lists, never its
 * whole folder. apps/web/build/copy-approved-assets.ts runs this at build time.
 */
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, isAbsolute, posix, resolve } from 'node:path';
import { err, ok, type Result } from '@contracts/common';
import { parseAssetCatalog, type AssetCatalog } from '../../domain/avatar-catalog';

export interface AssetCopy {
  readonly id: string;
  readonly from: string;
  readonly to: string;
}

export interface AssetCopyReport {
  readonly copied: readonly string[];
  readonly skipped: readonly string[];
}

/** A catalog path is shippable only if it is a plain relative path under `assets/`. */
export function isShippableAssetPath(path: string): boolean {
  if (isAbsolute(path) || path.includes('\\') || path.includes('\0')) return false;
  const normal = posix.normalize(path);
  return normal === path && normal.startsWith('assets/') && !normal.split('/').includes('..');
}

/** A file name inside a multi-file entry's folder: one plain segment, no separators. */
function isPlainFileName(name: string): boolean {
  return name !== '.' && name !== '..' && !/[/\\\0]/.test(name);
}

/**
 * The catalog paths an approved entry ships. A single-file entry ships `path`.
 * A multi-file entry (`files`) names a folder ending in `/` and ships each file in it.
 * A folder without `files`, or `files` on a non-folder path, is rejected.
 */
function shippedPaths(asset: AssetCatalog['assets'][number]): Result<string[]> {
  const reject = (why: string) => err<string[]>('ASSET_PATH_REJECTED', `${asset.id} ${why}`);
  const isFolder = asset.path.endsWith('/');
  if (!asset.files) {
    if (isFolder) return reject('path is a folder but the entry lists no files');
    return isShippableAssetPath(asset.path)
      ? ok([asset.path])
      : reject('path is not a plain path under assets/');
  }
  if (!isFolder) return reject('lists files but its path is not a folder ending in /');
  const paths: string[] = [];
  for (const name of asset.files) {
    const path = asset.path + name;
    if (!isPlainFileName(name) || !isShippableAssetPath(path)) {
      return reject('lists a file that is not a plain name inside its folder under assets/');
    }
    paths.push(path);
  }
  return ok(paths);
}

export function planApprovedAssetCopies(
  catalog: AssetCatalog,
  sourceRoot: string,
  outDir: string,
): Result<{ copies: AssetCopy[]; skipped: string[] }> {
  const copies: AssetCopy[] = [];
  const skipped: string[] = [];
  for (const asset of catalog.assets) {
    if (asset.status !== 'approved') {
      skipped.push(asset.id);
      continue;
    }
    const paths = shippedPaths(asset);
    if (!paths.ok) return paths;
    for (const path of paths.value) {
      copies.push({ id: asset.id, from: resolve(sourceRoot, path), to: resolve(outDir, path) });
    }
  }
  return ok({ copies, skipped });
}

/** Copies approved files; any missing file fails the whole build (fail loud). */
export async function copyApprovedAssets(
  catalogJson: unknown,
  sourceRoot: string,
  outDir: string,
): Promise<Result<AssetCopyReport>> {
  const catalog = parseAssetCatalog(catalogJson);
  if (!catalog.ok) return catalog;
  const plan = planApprovedAssetCopies(catalog.value, sourceRoot, outDir);
  if (!plan.ok) return plan;
  const copied: string[] = [];
  for (const copy of plan.value.copies) {
    try {
      await mkdir(dirname(copy.to), { recursive: true });
      await copyFile(copy.from, copy.to);
    } catch (error) {
      const code = (error as { code?: unknown }).code;
      return err(
        code === 'ENOENT' ? 'ASSET_FILE_MISSING' : 'ASSET_COPY_FAILED',
        `cannot copy ${copy.id}${typeof code === 'string' ? ` (${code})` : ''}`,
      );
    }
    if (!copied.includes(copy.id)) copied.push(copy.id);
  }
  return ok({ copied, skipped: plan.value.skipped });
}
