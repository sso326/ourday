/**
 * U4 on the venue screen (U6 follow-up, U6 code generation plan Step 27, decided by both
 * 2026-12-17). The venue page (apps/web/venue) hands U1's venue garden these pieces next to
 * U6's, so the big screen shows the guests' flowers too:
 * - the garden layer `flowers-venue`: one INT-001 sprite per flower, no taps, no ring or
 *   plate, and the off-screen flower list for screen readers;
 * - the realtime subscription `flowers-venue`: new flowers and message changes as they come
 *   (C3 sends them to venue connections too), and a full re-read on catch-up.
 *
 * The flowers come from GET /admin/api/flowers with the admin cookie (C6), the same list a
 * guest sees. Nothing here plants or writes. Without INT-001 approved there are no pieces.
 */
import { err, type Result } from '@contracts/common';
import type { VisibleFlower } from '@contracts/garden-records-read';
import type {
  GardenLayerRegistration,
  RealtimeSubscriptionRegistration,
} from '@contracts/guest-app-slots';
import { computeFlowerSpots } from '../domain/flower-spots';
import { createFlowerLayer, FLOWER_ASSET, FLOWER_SELECTION_ASSET } from './FlowerLayer';
import { createFlowerStore } from './flower-store';
import type { FlowersApi } from './flowers-api';
import './flowers.css';

export const VENUE_FLOWERS_URL = '/admin/api/flowers';
export const VENUE_LAYER_ID = 'flowers-venue';
export const VENUE_SUBSCRIPTION_ID = 'flowers-venue';

export interface VenueFlowers {
  readonly flowers: VisibleFlower[];
}

export interface VenueFlowersApi {
  list(): Promise<Result<VenueFlowers>>;
}

const NETWORK: Result<never> = {
  ok: false,
  error: { code: 'NETWORK', retryable: true, message: 'network failure' },
};

function isResult(value: unknown): value is Result<unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as { ok?: unknown; error?: { code?: unknown } };
  return v.ok === true || (v.ok === false && typeof v.error?.code === 'string');
}

/** Reads the venue flower list; the admin cookie travels by itself. Never throws. */
export function createVenueFlowersApi(
  fetchImpl: typeof fetch = (...args) => fetch(...args),
): VenueFlowersApi {
  return {
    async list() {
      try {
        const response = await fetchImpl(VENUE_FLOWERS_URL, {
          method: 'GET',
          credentials: 'same-origin',
        });
        const json: unknown = await response.json().catch(() => null);
        return isResult(json) ? (json as Result<VenueFlowers>) : NETWORK;
      } catch {
        return NETWORK;
      }
    },
  };
}

export interface U4VenuePieces {
  readonly layers: readonly GardenLayerRegistration[];
  readonly subscriptions: readonly RealtimeSubscriptionRegistration[];
}

export interface U4VenuePiecesOptions {
  /** The approved assets of the venue page; INT-001 must be among them. */
  readonly assets: readonly { readonly id: string }[];
  /** The venue flower read; tests pass a fake. */
  readonly api?: VenueFlowersApi;
}

const NOT_ON_VENUE = 'NOT_ON_VENUE';

export function createU4VenuePieces(options: U4VenuePiecesOptions): U4VenuePieces {
  const none: U4VenuePieces = { layers: [], subscriptions: [] };
  if (!options.assets.some((a) => a.id === FLOWER_ASSET)) return none; // BR7.1
  const spots = computeFlowerSpots();
  if (!spots.ok) {
    console.error(`[flowers] venue flower spots unavailable: ${spots.error.code}`);
    return none;
  }
  const venueApi = options.api ?? createVenueFlowersApi();
  // The shared store reads through this; the venue never plants or writes.
  const api: FlowersApi = {
    list: async () => {
      const read = await venueApi.list();
      return read.ok
        ? { ok: true, value: { flowers: read.value.flowers, myFlowerId: null, writable: false } }
        : read;
    },
    plant: async () => err(NOT_ON_VENUE, 'the venue screen does not plant'),
    writeMessage: async () => err(NOT_ON_VENUE, 'the venue screen does not write'),
  };
  const store = createFlowerStore({ api, spots: spots.value });
  const layer = createFlowerLayer(store, () => undefined, {
    id: VENUE_LAYER_ID,
    variant: 'venue',
    extended: options.assets.some((a) => a.id === FLOWER_SELECTION_ASSET),
  });
  const subscription: RealtimeSubscriptionRegistration = {
    id: VENUE_SUBSCRIPTION_ID,
    types: ['flowerPlanted', 'messageUpdated', 'messageHidden', 'messageShown'],
    onMessage: (message) => store.apply(message),
    onCatchUp: () => void store.load(),
  };
  return { layers: [layer.registration], subscriptions: [subscription] };
}
