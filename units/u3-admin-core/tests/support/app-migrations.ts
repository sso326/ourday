/**
 * One of the two places U3 tests reach into apps/web (with app-composition.ts):
 * the test database applies the U1 and U3 migrations through the same list and
 * function the server uses (approved plan Step 3, Step 6).
 */
// eslint-disable-next-line no-restricted-imports -- test-only: apply U1+U3 migrations the way the server does (plan Step 3)
export { applyMigrationDirs, sourceMigrationDirs } from '../../../../apps/web/server/migrations';
