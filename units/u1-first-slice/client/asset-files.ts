/**
 * The approved assets the browser may use and the C4 rule for one file of a folder entry
 * (assetUrl, showSprite and showLargeSprite). No DOM and no engine here, so the garden layer
 * host and node tests can use it.
 */

/** One approved catalog entry as the page's boot data carries it (FR13.1). */
export interface BootAsset {
  readonly id: string;
  readonly path: string;
  /** A folder entry's file names, as the catalog lists them (none for a single file). */
  readonly files?: readonly string[];
}

/** Why an approved asset file cannot be used. */
export type AssetFileRefusal =
  'NOT_APPROVED' | 'FILE_REQUIRED' | 'FILE_NOT_LISTED' | 'FILE_NOT_EXPECTED';

export type AssetFileAnswer =
  | { readonly ok: true; readonly url: string }
  | { readonly ok: false; readonly code: AssetFileRefusal };

/** Release revision for changed pixel PNGs. The server caches unhashed files for
 * one hour, so repeat guests otherwise see last release's incompatible sprite sheet. */
export function pixelAssetRevision(url: string): string {
  if (url === '/assets/pixel/garden/memory-walk/walk-gate.png') return `${url}?v=20261229-1`;
  const changed = /^\/assets\/pixel\/(?:characters\/(?:hair|outfits)\/[^/]+\.png|garden\/memory-walk\/album-stand\.png|interactions\/flowers\/guest-flower-selection\.png)$/;
  return changed.test(url) ? `${url}?v=20261228-2` : url;
}

/**
 * The URL of an approved asset, or one file of it. A folder entry (path ending in /) needs
 * one plain file name, one of the files the catalog lists for it when the list is known
 * (the server always sends it); a single-file entry takes none.
 */
export function approvedAssetFile(
  assets: readonly BootAsset[],
  id: string,
  file?: string,
): AssetFileAnswer {
  const asset = assets.find((a) => a.id === id);
  if (!asset) return { ok: false, code: 'NOT_APPROVED' };
  const isFolder = asset.path.endsWith('/');
  if (file === undefined)
    return isFolder ? { ok: false, code: 'FILE_REQUIRED' } : { ok: true, url: pixelAssetRevision(`/${asset.path}`) };
  if (!isFolder) return { ok: false, code: 'FILE_NOT_EXPECTED' };
  const plainName = file !== '.' && file !== '..' && /^[^/\\\0]+$/.test(file);
  const listed = asset.files === undefined || asset.files.includes(file);
  return plainName && listed
    ? { ok: true, url: pixelAssetRevision(`/${asset.path}${file}`) }
    : { ok: false, code: 'FILE_NOT_LISTED' };
}

/** C4 assetUrl: approvedAssetFile's URL, or undefined for anything it refuses. */
export function approvedAssetUrl(
  assets: readonly BootAsset[],
  id: string,
  file?: string,
): string | undefined {
  const found = approvedAssetFile(assets, id, file);
  return found.ok ? found.url : undefined;
}
