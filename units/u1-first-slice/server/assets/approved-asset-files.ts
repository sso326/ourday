/**
 * Which asset files may ship (FR13.1): only catalog entries with `status: approved`,
 * only paths inside `assets/`. Files on disk that the catalog does not list are
 * never copied. apps/web/build/copy-approved-assets.ts runs this at build time.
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
    if (!isShippableAssetPath(asset.path)) {
      return err('ASSET_PATH_REJECTED', `${asset.id} path is not a plain path under assets/`);
    }
    copies.push({
      id: asset.id,
      from: resolve(sourceRoot, asset.path),
      to: resolve(outDir, asset.path),
    });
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
    copied.push(copy.id);
  }
  return ok({ copied, skipped: plan.value.skipped });
}
