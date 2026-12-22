/**
 * The test database applies every Unit's migrations (U1 to U5; U7 has none) through the
 * same list and function the server uses (code generation plan Step 12).
 */
// eslint-disable-next-line no-restricted-imports -- test-only: apply all migrations the way the server does (plan Step 12)
export { applyMigrationDirs, sourceMigrationDirs } from '../../../../apps/web/server/migrations';
