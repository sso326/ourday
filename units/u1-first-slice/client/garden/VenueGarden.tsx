/**
 * The venue screen garden (U6 functional design [Q5] A, "공유 계약과 다른 폴더에 필요한
 * 변경" 1, 2; U6 BR3.2, BR3.3, BR3.6): GardenScreen in its venue variant. It holds the garden
 * state from the connection itself (sessionReady, gardenStateChanged) for the C4 layer
 * overlays, and after a dropped connection it keeps the garden on screen and connects again
 * after a pause. A refused connection (the admin login ran out) opens the venue page again,
 * where the server sends a signed-out admin to the login screen.
 *
 * Feature Units plug in through a slot registry with the same C4 garden layers and realtime
 * subscriptions as the guest app; apps/web hands them over (mountVenueGarden in index.tsx).
 */
import { useState } from 'react';
import type { GardenState } from '@contracts/garden-state';
import { LOCKED_BOOT, type Boot, type BootAsset } from '../boot';
import type { ConnectionOptions } from '../realtime/garden-connection';
import type { SlotRegistry } from '../shell/slots';
import { GardenScreen, type GardenReconnect, type GardenReconnectHooks } from './GardenScreen';
import type { GardenViewportFactory } from './viewport';

/** Pause before the venue screen connects again after a drop. */
export const VENUE_RECONNECT_DELAY_MS = 5_000;

/** Runs `fn` after `ms`; returns the function that cancels it. */
export type Schedule = (fn: () => void, ms: number) => () => void;

const browserSchedule: Schedule = (fn, ms) => {
  const handle = window.setTimeout(fn, ms);
  return () => window.clearTimeout(handle);
};

/**
 * Reconnect controller for the venue screen: after each drop it waits `delayMs` and opens
 * the connection again, as often as needed. Nothing is shown; the last garden stays.
 */
export function createVenueReconnect(
  hooks: GardenReconnectHooks,
  delayMs: number = VENUE_RECONNECT_DELAY_MS,
  schedule: Schedule = browserSchedule,
): GardenReconnect {
  let cancel: (() => void) | null = null;
  const stop = () => {
    cancel?.();
    cancel = null;
  };
  return {
    connected() {
      stop();
      hooks.setStatusChip('connected');
    },
    dropped() {
      hooks.setStatusChip('reconnecting');
      if (cancel) return;
      cancel = schedule(() => {
        cancel = null;
        hooks.reconnect();
      }, delayMs);
    },
    dispose: stop,
    View: () => null,
  };
}

export interface VenueGardenProps {
  readonly slots: SlotRegistry;
  /** Approved catalog assets (id and path) the garden may draw. */
  readonly assets: readonly BootAsset[];
  /** Test seams; production uses the defaults. */
  readonly viewportFactory?: GardenViewportFactory;
  readonly connectionOptions?: ConnectionOptions;
  readonly reload?: () => void;
  readonly reconnectDelayMs?: number;
  readonly schedule?: Schedule;
}

export function VenueGarden({
  slots,
  assets,
  viewportFactory,
  connectionOptions,
  reload,
  reconnectDelayMs,
  schedule,
}: VenueGardenProps) {
  const [gardenState, setGardenState] = useState<GardenState | null>(null);
  const [boot] = useState<Boot>(() => ({
    ...LOCKED_BOOT,
    avatars: { ...LOCKED_BOOT.avatars, approvedAssetIds: assets.map((a) => a.id) },
    assets,
  }));
  return (
    <GardenScreen
      boot={boot}
      self={null}
      variant="venue"
      firstVisit={false}
      adjustedSlots={[]}
      slots={slots}
      onGardenState={setGardenState}
      gardenState={gardenState}
      extensions={{
        createReconnect: (hooks) => createVenueReconnect(hooks, reconnectDelayMs, schedule),
      }}
      {...(viewportFactory ? { viewportFactory } : {})}
      {...(connectionOptions ? { connectionOptions } : {})}
      {...(reload ? { reload } : {})}
    />
  );
}
