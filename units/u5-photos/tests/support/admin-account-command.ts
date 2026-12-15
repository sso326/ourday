/**
 * The only place U5 tests reach into U3: admins are made with U3's real account
 * command (unit-test-instructions "흉내 내기 기준": other Units are not faked).
 * U5 code never imports U3; at run time U5 sees admins only through C6 requireAdmin.
 */
// eslint-disable-next-line no-restricted-imports -- test-only: make admins with U3's account command (unit-test-instructions)
export { createAdminAccount } from '../../../u3-admin-core/server/access/account-commands';
