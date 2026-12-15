/**
 * The only place U4 tests reach into U3: admins are made with U3's real account
 * command, the way unit-test-instructions.md "테스트 데이터" says (U3 계정 명령).
 * U4 code never imports U3; at run time U4 sees admins only through C6 requireAdmin.
 */
// eslint-disable-next-line no-restricted-imports -- test-only: make admins with U3's account command (unit-test-instructions 테스트 데이터)
export { createAdminAccount } from '../../../u3-admin-core/server/access/account-commands';
