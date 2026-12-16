/**
 * U1 entries for apps/web.
 * - mountGuestApp: the guest app. Other Units plug into `slots` (C4) before mount, and may
 *   hand screen pieces in through `extensions` (U2, [Q5] A).
 * - mountVenueGarden: the venue screen garden (U6 functional design [Q5] A, BR3.3). Garden
 *   layers and realtime subscriptions come in the same C4 shapes as in the guest app.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type {
  GardenLayerRegistration,
  RealtimeSubscriptionRegistration,
} from '@contracts/guest-app-slots';
import { readBootFromDocument, type BootAsset } from './boot';
import { VenueGarden, type VenueGardenProps } from './garden/VenueGarden';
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

export interface VenueGardenOptions {
  /** C4 garden layers drawn on the venue garden (U4 flowers, U6 Festival), in order. */
  readonly layers: readonly GardenLayerRegistration[];
  /** C4 realtime subscriptions on the venue connection (U6 VenueOverlay). */
  readonly subscriptions: readonly RealtimeSubscriptionRegistration[];
  /**
   * Approved catalog assets (id and path). Left out, they are read from the page's boot
   * data like the guest app does.
   */
  readonly assets?: readonly BootAsset[];
  /** Test seams only; production passes none. */
  readonly seams?: Partial<
    Pick<
      VenueGardenProps,
      'viewportFactory' | 'connectionOptions' | 'reload' | 'reconnectDelayMs' | 'schedule'
    >
  >;
}

/**
 * Mounts the venue screen garden (fixed whole-garden camera, no own avatar, connected to
 * /admin/ws/garden); returns a function that unmounts it. Two pieces with the same id are a
 * composition mistake: it throws and mounts nothing.
 */
export function mountVenueGarden(root: HTMLElement, options: VenueGardenOptions): () => void {
  const assets = options.assets ?? readBootFromDocument(document).assets;
  const slots = createSlotRegistry({ assets });
  for (const layer of options.layers) {
    const added = slots.registerGardenLayer(layer);
    if (!added.ok) throw new Error(`venue garden layer ${layer.id}: ${added.error.code}`);
  }
  for (const subscription of options.subscriptions) {
    const added = slots.registerRealtimeSubscription(subscription);
    if (!added.ok)
      throw new Error(`venue realtime subscription ${subscription.id}: ${added.error.code}`);
  }
  const reactRoot = createRoot(root);
  reactRoot.render(
    <StrictMode>
      <VenueGarden slots={slots} assets={assets} {...options.seams} />
    </StrictMode>,
  );
  return () => reactRoot.unmount();
}
