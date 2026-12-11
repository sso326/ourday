/**
 * U1 guest app entry for apps/web. Other Units plug into `slots` (C4) before mount.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { readBootFromDocument } from './boot';
import { GuestApp } from './GuestApp';
import { createSlotRegistry, type SlotRegistry } from './shell/slots';
import './styles.css';

export { createSlotRegistry, type SlotRegistry };

export function mountGuestApp(root: HTMLElement, slots: SlotRegistry = createSlotRegistry()): void {
  const boot = readBootFromDocument(document);
  createRoot(root).render(
    <StrictMode>
      <GuestApp boot={boot} slots={slots} />
    </StrictMode>,
  );
}
