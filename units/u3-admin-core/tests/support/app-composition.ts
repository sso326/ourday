/**
 * One of the two places U3 tests reach into apps/web (with app-migrations.ts):
 * integration tests run the real U1+U3 composition (approved plan Step 3).
 * U3 code itself never imports apps/ or another Unit; only these test re-exports do.
 */
// eslint-disable-next-line no-restricted-imports -- test-only: run the real apps/web composition (plan Step 3)
export { composeServer, type ComposedServer } from '../../../../apps/web/server/compose';
