/**
 * Guest app start. Composition only: other Units register their C4 slot pieces on
 * `slots` and hand their screen pieces to U1 here before mounting.
 * - U2 (guest entry): wedding info and "내 정보" slots, G2, G8, G3, G6, G7.
 * - U4 (flowers and messages): dock button, two sheets, garden layer, realtime subscription.
 * - U5 (photos): dock button "사진" without an icon and the photo sheet.
 * - U6 (Festival): garden layer with the celebration frame, realtime subscription.
 * - U7 (Memory Garden): garden layer with the banner, dock button "전체 보기".
 */
import {
  createSlotRegistry,
  mountGuestApp,
  type GuestAppSeams as U1Seams,
} from '../../../units/u1-first-slice/client/index';
import {
  registerU2,
  type RegisterU2Options,
} from '../../../units/u2-guest-entry/client/register-u2';
import { useSyncExternalStore } from 'react';
import { GuestMemories } from '../../../units/u1-first-slice/client/garden/GuestMemories';
import { readBootFromDocument } from '../../../units/u1-first-slice/client/boot';
import { GuestAvatarEditor } from '../../../units/u1-first-slice/client/entry/GuestAvatarEditor';
import { registerU4GuestPieces } from '../../../units/u4-flowers-messages/client/register-guest-pieces';
import { registerU5GuestPieces } from '../../../units/u5-photos/client/register-guest-pieces';
import { registerU6GuestPieces } from '../../../units/u6-festival/client/register-guest-pieces';
import { registerU7GuestPieces } from '../../../units/u7-memory-garden/client/register-guest-pieces';

/** Test seams only; production passes none. */
export interface GuestAppSeams {
  readonly u1?: U1Seams;
  readonly u2?: RegisterU2Options;
}

/** Puts the Units together and mounts the guest app; returns an unmount function. */
export function startGuestApp(root: HTMLElement, seams: GuestAppSeams = {}): () => void {
  const slots = createSlotRegistry();
  const u4 = registerU4GuestPieces(slots);
  // A duplicate id is a composition mistake: the app does not start half-registered.
  if (!u4.ok) throw new Error(`U4 could not register its guest pieces: ${u4.error.code}`);
  const store = u4.value?.store;
  const MemoryPanel: NonNullable<RegisterU2Options['MemoryPanel']> = ({ guest, gardenState }) => {
    const state = useSyncExternalStore(
      store?.subscribe ?? (() => () => undefined),
      store?.getState ?? (() => null),
      store?.getState ?? (() => null),
    );
    const flower = state?.myFlowerId ? state.flowers.get(state.myFlowerId) ?? null : null;
    return <GuestMemories boot={readBootFromDocument(document)} guest={guest} gardenState={gardenState} flower={flower}
      flowerState={state?.loadState ?? 'failed'} retry={() => { void store?.load(); }} />;
  };
  const u2 = registerU2(slots, { AvatarEditor: GuestAvatarEditor, ...(store ? { MemoryPanel } : {}), ...seams.u2 });
  const u5 = registerU5GuestPieces(slots);
  if (!u5.ok) throw new Error(`U5 could not register its guest pieces: ${u5.error.code}`);
  const u6 = registerU6GuestPieces(slots);
  if (!u6.ok) throw new Error(`U6 could not register its guest pieces: ${u6.error.code}`);
  const u7 = registerU7GuestPieces(slots);
  if (!u7.ok) throw new Error(`U7 could not register its guest pieces: ${u7.error.code}`);
  return mountGuestApp(root, slots, u2, seams.u1);
}

const root = document.getElementById('root');
if (root) startGuestApp(root);
