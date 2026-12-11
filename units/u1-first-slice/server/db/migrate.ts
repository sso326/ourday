/**
 * Migration runner. Applies every `NNNN_name.sql` file in order, each in its own
 * transaction, and records it in `schema_migrations` so `release_command` can run
 * on every deploy without re-applying files (plan Assumptions).
 * Files only ever add (team.md Deployment).
 */
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { err, ok, type Result } from '@contracts/common';
import type { Database } from './database';

const FILE_PATTERN = /^\d{4}_[a-z0-9_]+\.sql$/;

/**
 * `migrations/` next to this module. In the source tree that is
 * units/u1-first-slice/server/db/migrations; in the server bundle (dist/migrate.js)
 * it is dist/migrations, where the build copies the SQL files.
 */
export function defaultMigrationsDir(): string {
  return join(dirname(fileURLToPath(import.meta.url)), 'migrations');
}

export async function applyMigrations(
  db: Database,
  directory: string,
): Promise<Result<{ applied: string[] }>> {
  let files: string[];
  try {
    files = (await readdir(directory)).filter((f) => FILE_PATTERN.test(f)).sort();
  } catch {
    return err('MIGRATIONS_NOT_FOUND', `cannot read migrations directory ${directory}`);
  }

  try {
    await db.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    );
    const done = await db.query<{ version: string }>('SELECT version FROM schema_migrations');
    const appliedBefore = new Set(done.rows.map((r) => r.version));
    const applied: string[] = [];

    for (const file of files) {
      const version = file.replace(/\.sql$/, '');
      if (appliedBefore.has(version)) continue;
      const sql = await readFile(join(directory, file), 'utf8');
      await db.transaction(async (tx) => {
        await tx.query(sql);
        await tx.query('INSERT INTO schema_migrations (version) VALUES ($1)', [version]);
      });
      applied.push(version);
    }
    return ok({ applied });
  } catch (error) {
    const code = (error as { code?: unknown })?.code;
    return err(
      'MIGRATION_FAILED',
      `migration failed${typeof code === 'string' ? ` (${code})` : ''}`,
      true,
    );
  }
}
