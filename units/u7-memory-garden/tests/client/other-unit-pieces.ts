/**
 * The only places U7 screen tests reach into other Units: the dock acceptance test (US7.2)
 * puts U4's and U5's real guest pieces next to U7's on the same fake C4 slots, with fake
 * APIs, to see the Memory Garden dock as a guest sees it. U7 code never imports them.
 */
// eslint-disable-next-line no-restricted-imports -- test-only: U4's real dock button next to U7's (plan Step 12)
export { registerU4GuestPieces } from '../../../u4-flowers-messages/client/register-guest-pieces';
// eslint-disable-next-line no-restricted-imports -- test-only: U5's real dock button next to U7's (plan Step 12)
export { registerU5GuestPieces } from '../../../u5-photos/client/register-guest-pieces';
// eslint-disable-next-line no-restricted-imports -- test-only: U1's real guest camera rules behind the fake host (plan Step 10a)
export { GuestCamera, type CameraDriver } from '../../../u1-first-slice/client/garden/view-variant';
