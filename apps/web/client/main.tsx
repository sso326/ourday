/**
 * Guest app start. Composition only: other Units register their C4 slot pieces on
 * `slots` here before mounting (none yet in the first slice).
 */
import { createSlotRegistry, mountGuestApp } from '../../../units/u1-first-slice/client/index';

const root = document.getElementById('root');
if (root) {
  const slots = createSlotRegistry();
  mountGuestApp(root, slots);
}
