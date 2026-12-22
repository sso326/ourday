/**
 * The only places U7 tests reach into other Units (unit-test-instructions "흉내 내기 기준":
 * other Units are not faked, the real ones are composed):
 * - U3's admin account command makes admins (C6 sees them through requireAdmin);
 * - U5's memory photo store stands in for Tigris (its failure switches make the photo step fail);
 * - U4's flower spot list gives valid spots to plant on.
 * U7 code never imports another Unit; at run time it sees them through contracts only.
 */
// eslint-disable-next-line no-restricted-imports -- test-only: make admins with U3's account command (unit-test-instructions)
export { createAdminAccount } from '../../../u3-admin-core/server/access/account-commands';
// eslint-disable-next-line no-restricted-imports -- test-only: U5's memory store instead of Tigris (unit-test-instructions)
export {
  createMemoryPhotoStorage,
  type MemoryPhotoStorage,
} from '../../../u5-photos/server/storage/memory-storage';
// eslint-disable-next-line no-restricted-imports -- test-only: valid flower spots to plant on (unit-test-instructions)
export { computeFlowerSpots } from '../../../u4-flowers-messages/domain/flower-spots';
