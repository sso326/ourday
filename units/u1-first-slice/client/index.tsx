/**
 * U1 guest app entry for apps/web. Other Units plug into `slots` (C4) before mount,
 * and may hand screen pieces in through `extensions` (U2, [Q5] A).
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { readBootFromDocument } from './boot';
import { GuestApp, type GuestAppExtensions, type GuestAppProps } from './GuestApp';
import { createSlotRegistry, type SlotRegistry } from './shell/slots';
import './styles.css';

export { createSlotRegistry, type SlotRegistry };
export type { GuestAppExtensions };
export type {
  EntryPieceProps,
  GardenOverlayProps,
  LoadFailedScreenProps,
  PrivacyNoticeProps,
  ReturningEntryProps,
} from './GuestApp';
export type {
  GardenExtensions,
  GardenFullProps,
  GardenReconnect,
  GardenReconnectHooks,
} from './garden/GardenScreen';

/** Test seams only; production passes none. */
export type GuestAppSeams = Partial<
  Pick<GuestAppProps, 'register' | 'passingMs' | 'viewportFactory' | 'connectionOptions' | 'reload'>
>;

/** Mounts the guest app; returns a function that unmounts it. */
export function mountGuestApp(
  root: HTMLElement,
  slots: SlotRegistry = createSlotRegistry(),
  extensions: GuestAppExtensions = {},
  seams: GuestAppSeams = {},
): () => void {
  const boot = readBootFromDocument(document);
  const reactRoot = createRoot(root);
  reactRoot.render(
    <StrictMode>
      <GuestApp boot={boot} slots={slots} extensions={extensions} {...seams} />
    </StrictMode>,
  );
  return () => reactRoot.unmount();
}
