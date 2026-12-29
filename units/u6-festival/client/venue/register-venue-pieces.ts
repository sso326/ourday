/**
 * U6's pieces for the venue screen garden (BR3.3): one C4 garden layer `festival-venue`
 * (the bloom and the couple on the garden, and VenueOverlay over it) and one realtime
 * subscription `festival-venue` (messageHidden, catch-up). apps/web/venue hands them to
 * U1's mountVenueGarden with the approved assets from the page.
 */
import type {
  GardenLayerRegistration,
  RealtimeSubscriptionRegistration,
} from '@contracts/guest-app-slots';
import { VENUE_BOOT_ELEMENT_ID } from './venue-boot';
import { assetUrlFrom, type ApprovedAsset } from '../asset-url';
import { FESTIVAL_ART, type FestivalArtSlots } from '../festival-art-slots';
import { createFestivalLayer } from '../festival-layer';
import { browserTimers, prefersReducedMotion, type FestivalTimers } from '../timers';
import { createVenueApi, type VenueApi } from './venue-api';
import { createVenueOverlay } from './VenueOverlay';
import { createVenueStore, type VenueStore } from './venue-store';
import '../festival.css';

export const VENUE_LAYER_ID = 'festival-venue';
export const VENUE_SUBSCRIPTION_ID = 'festival-venue';
export { VENUE_BOOT_ELEMENT_ID };

export interface U6VenuePieces {
  readonly layers: GardenLayerRegistration[];
  readonly subscriptions: RealtimeSubscriptionRegistration[];
  readonly venue: VenueStore;
}

export interface U6VenueOptions {
  readonly assets: readonly ApprovedAsset[];
  /** Test seams; production passes none. */
  readonly api?: VenueApi;
  readonly art?: FestivalArtSlots;
  readonly timers?: FestivalTimers;
  readonly random?: () => number;
  readonly reducedMotion?: () => boolean;
}

export function createU6VenuePieces(options: U6VenueOptions): U6VenuePieces {
  const art = options.art ?? FESTIVAL_ART;
  const timers = options.timers ?? browserTimers;
  const reducedMotion = options.reducedMotion ?? prefersReducedMotion;
  const assetUrl = assetUrlFrom(options.assets);
  const venue = createVenueStore({
    api: options.api ?? createVenueApi(),
    timers,
    random: options.random ?? Math.random,
  });
  // The venue has no welcome, and its frame is driven by the venue store.
  const layer = createFestivalLayer({
    art,
    assetUrl,
    store: null,
    timers,
    reducedMotion,
    welcomeMemory: null,
    retainFinalArt: true,
  });
  return {
    venue,
    layers: [
      {
        id: VENUE_LAYER_ID,
        attach: (host) => layer.attach(host),
        detach: () => layer.detach(),
        overlay: createVenueOverlay({ venue, layer, art, assetUrl, reducedMotion }),
      },
    ],
    subscriptions: [
      {
        id: VENUE_SUBSCRIPTION_ID,
        types: ['messageHidden'],
        onMessage(message) {
          if (message.type === 'messageHidden') venue.hideMessage(message.payload.messageId);
        },
        onCatchUp: () => venue.catchUp(),
      },
    ],
  };
}
