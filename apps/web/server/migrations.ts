/**
 * The migration folders of every Unit, in the order they apply, and the function
 * that applies them (`npm run migrate`, Fly `release_command`, tests).
 * File numbers are global across Units (0001 U1, 0002 U3, 0003 U2, ...), and each file is
 * recorded in `schema_migrations` by its name, so re-running applies nothing new.
 * The server build copies every folder's files into one dist/migrations folder.
 */
import { fileURLToPath } from 'node:url';
import { ok, type Result } from '@contracts/common';
import type { Database } from '../../../units/u1-first-slice/server/db/database';
import { applyMigrations } from '../../../units/u1-first-slice/server/db/migrate';

const fromRoot = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

/** Source-tree migration folders, in apply order. */
export const MIGRATION_SOURCE_DIRS = [
  'units/u1-first-slice/server/db/migrations',
  'units/u3-admin-core/server/db/migrations',
  'units/u2-guest-entry/server/db/migrations',
  'units/u4-flowers-messages/server/db/migrations',
  'units/u5-photos/server/db/migrations',
  'units/u4-flowers-messages/server/db/flower-style-migrations',
] as const;

/** Absolute source-tree folders (tests and local runs from the repository). */
export function sourceMigrationDirs(): string[] {
  return MIGRATION_SOURCE_DIRS.map(fromRoot);
}

/** Applies each folder in order; stops at the first failure. */
export async function applyMigrationDirs(
  db: Database,
  directories: readonly string[],
): Promise<Result<{ applied: string[] }>> {
  const applied: string[] = [];
  for (const directory of directories) {
    const result = await applyMigrations(db, directory);
    if (!result.ok) return result;
    applied.push(...result.value.applied);
  }
  return ok({ applied });
}
