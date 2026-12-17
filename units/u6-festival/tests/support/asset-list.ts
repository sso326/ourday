/**
 * Stand-ins for the approved asset list the server reads at start (readiness, BR5.1):
 * the real catalog (FES-001 to FES-003 approved since Batch 04), the same catalog with
 * one FES entry not approved, and a list that cannot be read at all.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const fromRoot = (path: string) => fileURLToPath(new URL(`../../../../${path}`, import.meta.url));

interface CatalogLike {
  readonly assets: ReadonlyArray<Record<string, unknown> & { id: string; status: string }>;
}

export const REAL_CATALOG = JSON.parse(
  readFileSync(fromRoot('assets/asset-catalog.json'), 'utf8'),
) as CatalogLike;

/** The real catalog with the given ids set to a status other than approved. */
export function catalogWithout(...ids: string[]): CatalogLike {
  return {
    ...REAL_CATALOG,
    assets: REAL_CATALOG.assets.map((a) => (ids.includes(a.id) ? { ...a, status: 'planned' } : a)),
  };
}

export type CatalogReader = () => Promise<unknown>;

export const readsCatalog =
  (catalog: unknown = REAL_CATALOG): CatalogReader =>
  async () =>
    catalog;

/** A reader that fails `failures` times (Infinity: always), then answers the catalog. */
export function flakyCatalog(
  failures: number,
  catalog: unknown = REAL_CATALOG,
): CatalogReader & { calls: number } {
  const reader = Object.assign(
    async () => {
      reader.calls += 1;
      if (reader.calls <= failures)
        throw Object.assign(new Error('EIO: test read failure'), { code: 'EIO' });
      return catalog;
    },
    { calls: 0 },
  );
  return reader;
}
