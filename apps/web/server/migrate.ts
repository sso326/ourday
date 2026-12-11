/**
 * Applies the SQL migrations (Fly `release_command`, `npm run migrate`).
 * The build copies every Unit's migration files (U1, U3) into dist/migrations
 * next to this file (see migrations.ts and vite.config.ts).
 * Needs DATABASE_URL; prints only migration versions.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPgDatabase } from '../../../units/u1-first-slice/server/db/database';
import { applyMigrationDirs } from './migrations';

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), 'migrations');

async function run(): Promise<number> {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    console.error('DATABASE_URL is required');
    return 1;
  }
  const db = createPgDatabase({
    connectionString,
    max: 1,
    logger: { warn: (obj, msg) => console.warn(msg ?? 'database warning', JSON.stringify(obj)) },
  });
  try {
    const result = await applyMigrationDirs(db, [migrationsDir]);
    if (!result.ok) {
      console.error(`migration failed: ${result.error.code} ${result.error.message}`);
      return 1;
    }
    console.log(
      result.value.applied.length > 0
        ? `applied: ${result.value.applied.join(', ')}`
        : 'database is up to date',
    );
    return 0;
  } finally {
    await db.close();
  }
}

run()
  .then((code) => process.exit(code))
  .catch((error: unknown) => {
    console.error(`migration failed: ${error instanceof Error ? error.name : 'unknown error'}`);
    process.exit(1);
  });
