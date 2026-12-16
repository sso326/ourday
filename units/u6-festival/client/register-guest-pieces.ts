/**
 * The one function apps/web calls to put U6 into the guest app (C4 slots only;
 * functional-spec "공유 계약과 다른 폴더에 필요한 변경"). It registers:
 * - the garden layer `festival` (FestivalLayer: bloom, couple, and the overlay with the
 *   chip, the welcome, the celebration frame and the falling petals);
 * - the realtime subscription `festival` (messageHidden, catch-up).
 * No dock button and no sheet. A duplicate id stops at the first refusal and nothing else
 * is registered.
 */
import { err, ok, type Result } from '@contracts/common';
import type { GuestAppSlots } from '@contracts/guest-app-slots';
import { createFestivalApi, type FestivalApi } from './festival-api';
import { FESTIVAL_ART, type FestivalArtSlots } from './festival-art-slots';
import { createFestivalLayer, sessionWelcomeMemory, type WelcomeMemory } from './festival-layer';
import { createFestivalRealtime } from './festival-realtime';
import { createFestivalOverlay } from './FestivalOverlay';
import { createFrameStore } from './frame-store';
import { browserTimers, prefersReducedMotion, type FestivalTimers } from './timers';
import './festival.css';

export const LAYER_ID = 'festival';
export const SUBSCRIPTION_ID = 'festival';

export interface RegisterU6GuestPiecesOptions {
  /** Test seams; production passes none. */
  readonly api?: FestivalApi;
  readonly art?: FestivalArtSlots;
  readonly timers?: FestivalTimers;
  readonly random?: () => number;
  readonly reducedMotion?: () => boolean;
  readonly welcomeMemory?: WelcomeMemory;
}

export function registerU6GuestPieces(
  slots: GuestAppSlots,
  options: RegisterU6GuestPiecesOptions = {},
): Result<void> {
  const api = options.api ?? createFestivalApi();
  const art = options.art ?? FESTIVAL_ART;
  const timers = options.timers ?? browserTimers;
  const reducedMotion = options.reducedMotion ?? prefersReducedMotion;
  const assetUrl = (id: string, file?: string) => slots.assetUrl(id, file);
  const store = createFrameStore({
    read: () => api.readFrame(),
    timers,
    random: options.random ?? Math.random,
  });
  const layer = createFestivalLayer({
    art,
    assetUrl,
    store,
    timers,
    reducedMotion,
    welcomeMemory: options.welcomeMemory ?? sessionWelcomeMemory,
  });
  const added = slots.registerGardenLayer({
    id: LAYER_ID,
    attach: (host) => layer.attach(host),
    detach: () => layer.detach(),
    overlay: createFestivalOverlay({ layer, store, art, assetUrl, reducedMotion }),
  });
  if (!added.ok) return err(added.error.code, added.error.message);
  const subscribed = slots.registerRealtimeSubscription(
    createFestivalRealtime(SUBSCRIPTION_ID, store),
  );
  if (!subscribed.ok) return err(subscribed.error.code, subscribed.error.message);
  return ok(undefined);
}
