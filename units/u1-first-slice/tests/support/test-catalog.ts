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

/**
 * The real project catalog. Since 2026-12-11 CHR-001..005 are approved and CHR-006
 * (accessories) is still draft, so only the accessory-free preset opens.
 */
export function loadRealCatalog(): AssetCatalog {
  return load(REAL_CATALOG_PATH);
}

/** The real catalog as it was before any guest avatar was approved (BR3.3 locked). */
export function loadLockedCatalog(): AssetCatalog {
  const real = loadRealCatalog();
  return {
    assets: real.assets.map((a) => (a.id.startsWith('CHR-') ? { ...a, status: 'draft' } : a)),
  };
}

/** Test-only catalog where the proposed CHR-001..006 are approved. No image files. */
export function loadTestCatalog(): AssetCatalog {
  return load(TEST_CATALOG_PATH);
}
