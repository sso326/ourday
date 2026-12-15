/**
 * The third place U5 tests reach into apps/web (with app-composition.ts and
 * app-migrations.ts): the photo store choice main.ts makes from the environment
 * (Unit-end review fix: memory store refused in deployed environments).
 * U5 code itself never imports apps/ or another Unit; only these test re-exports do.
 */
// eslint-disable-next-line no-restricted-imports -- test-only: the apps/web photo store choice (Unit-end review fix)
export * from '../../../../apps/web/server/photo-storage-config';
