/**
 * One of the two places U5 tests reach into apps/web (with app-composition.ts):
 * the test database applies every Unit's migrations (U1 to U5) through the same
 * list and function the server uses (approved plan Step 6).
 */
// eslint-disable-next-line no-restricted-imports -- test-only: apply all migrations the way the server does (plan Step 6)
export { applyMigrationDirs, sourceMigrationDirs } from '../../../../apps/web/server/migrations';
