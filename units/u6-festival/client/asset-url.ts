/**
 * URLs of approved assets on the venue page, which gets the approved list in its own boot
 * data (the guest app uses C4 assetUrl instead). Same rule as C4 assetUrl: a folder entry
 * (path ending in /) needs one plain file name, one of its listed files when the list is
 * known (the server sends it), a single-file entry takes none, and an id that is not in the
 * approved list has no URL (FR13.1).
 */
export interface ApprovedAsset {
  readonly id: string;
  readonly path: string;
  /** A folder entry's file names, as the catalog lists them (none for a single file). */
  readonly files?: readonly string[];
}

export type AssetUrl = (id: string, file?: string) => string | undefined;

export function assetUrlFrom(assets: readonly ApprovedAsset[]): AssetUrl {
  return (id, file) => {
    const asset = assets.find((a) => a.id === id);
    if (!asset) return undefined;
    const isFolder = asset.path.endsWith('/');
    if (file === undefined) return isFolder ? undefined : `/${asset.path}`;
    const plainName = file !== '.' && file !== '..' && /^[^/\\\0]+$/.test(file);
    const listed = asset.files === undefined || asset.files.includes(file);
    return isFolder && plainName && listed ? `/${asset.path}${file}` : undefined;
  };
}
