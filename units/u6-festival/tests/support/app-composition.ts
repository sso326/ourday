/**
 * One of the places U6 tests reach into apps/web: integration tests run the real
 * U1+U3+U2+U4+U5+U6 composition (approved plan Step 12). U6 code itself never imports
 * apps/ or another Unit; only these test re-exports do.
 */
// eslint-disable-next-line no-restricted-imports -- test-only: run the real apps/web composition (plan Step 12)
export * from '../../../../apps/web/server/compose';
