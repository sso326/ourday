/**
 * Guest app start. Composition only: other Units register their C4 slot pieces on
 * `slots` and hand their screen pieces to U1 here before mounting.
 * - U2 (guest entry): wedding info and "내 정보" slots, G2, G8, G3, G6, G7.
 */
import {
  createSlotRegistry,
  mountGuestApp,
  type GuestAppSeams as U1Seams,
} from '../../../units/u1-first-slice/client/index';
import { registerU2, type RegisterU2Options } from '../../../units/u2-guest-entry/client/register-u2';

/** Test seams only; production passes none. */
export interface GuestAppSeams {
  readonly u1?: U1Seams;
  readonly u2?: RegisterU2Options;
}

/** Puts the Units together and mounts the guest app; returns an unmount function. */
export function startGuestApp(root: HTMLElement, seams: GuestAppSeams = {}): () => void {
  const slots = createSlotRegistry();
  const u2 = registerU2(slots, seams.u2);
  return mountGuestApp(root, slots, u2, seams.u1);
}

const root = document.getElementById('root');
if (root) startGuestApp(root);
