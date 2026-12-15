/**
 * One of the two places U4 tests reach into apps/web (with app-migrations.ts):
 * integration tests run the real U1+U3+U4 composition (approved plan Step 9).
 * U4 code itself never imports apps/ or another Unit; only these test re-exports do.
 */
// eslint-disable-next-line no-restricted-imports -- test-only: run the real apps/web composition (plan Step 9)
export { composeServer, type ComposedServer } from '../../../../apps/web/server/compose';
