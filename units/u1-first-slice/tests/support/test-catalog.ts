import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseAssetCatalog, type AssetCatalog } from '../../domain/avatar-catalog';

export const REPO_ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
export const REAL_CATALOG_PATH = fileURLToPath(
  new URL('../../../../assets/asset-catalog.json', import.meta.url),
);
const TEST_CATALOG_PATH = fileURLToPath(new URL('./test-catalog.json', import.meta.url));

function load(path: string): AssetCatalog {
  const parsed = parseAssetCatalog(JSON.parse(readFileSync(path, 'utf8')));
  if (!parsed.ok) throw new Error(`catalog ${path} is invalid: ${parsed.error.message}`);
  return parsed.value;
}

/** The real project catalog. Today it has no approved guest avatar (BR3.3 locked). */
export function loadRealCatalog(): AssetCatalog {
  return load(REAL_CATALOG_PATH);
}

/** Test-only catalog where the proposed CHR-001..006 are approved. No image files. */
export function loadTestCatalog(): AssetCatalog {
  return load(TEST_CATALOG_PATH);
}
