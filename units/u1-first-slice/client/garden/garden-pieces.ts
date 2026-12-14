/**
 * How the garden screen runs other Units' C4 pieces: garden layers on the game view
 * and realtime subscriptions on the garden connection. A piece that throws is logged
 * and skipped; the garden keeps running.
 */
import type { ServerMessage } from '@contracts/garden-realtime';
import type {
  GardenLayerRegistration,
  GardenTapHandler,
  RealtimeSubscriptionRegistration,
} from '@contracts/guest-app-slots';
import { reportPieceError } from '../shell/PieceBoundary';
import type { GardenViewport, LayerHostHandle } from './viewport';

const NOT_HANDLED = { handled: false, walk: true } as const;

interface AttachedLayer {
  readonly layer: GardenLayerRegistration;
  readonly host: LayerHostHandle;
  readonly onTap: GardenTapHandler;
}

/** Attaches every layer to a ready view; returns the function that detaches them. */
export function attachGardenLayers(
  view: GardenViewport,
  layers: readonly GardenLayerRegistration[],
): () => void {
  const surface = view.layers;
  if (!surface || layers.length === 0) return () => undefined;
  const attached: AttachedLayer[] = [];
  for (const layer of layers) {
    const host = surface.createHost(layer.id);
    try {
      attached.push({ layer, host, onTap: layer.attach(host) });
    } catch (error) {
      host.dispose();
      reportPieceError(`garden layer ${layer.id}`, error);
    }
  }
  surface.setTapInterceptor((tile) => {
    for (const { layer, onTap } of attached) {
      try {
        const result = onTap(tile);
        if (result.handled) return result;
      } catch (error) {
        reportPieceError(`garden layer ${layer.id} tap`, error);
      }
    }
    return NOT_HANDLED;
  });
  return () => {
    surface.setTapInterceptor(null);
    for (const { layer, host } of attached) {
      try {
        layer.detach?.();
      } catch (error) {
        reportPieceError(`garden layer ${layer.id} detach`, error);
      }
      host.dispose();
    }
  };
}

/** Hands one server message to every subscription that asked for its type. */
export function deliverToSubscriptions(
  subscriptions: readonly RealtimeSubscriptionRegistration[],
  message: ServerMessage,
): void {
  for (const subscription of subscriptions) {
    if (!subscription.types.includes(message.type)) continue;
    try {
      subscription.onMessage(message);
    } catch (error) {
      reportPieceError(`realtime subscription ${subscription.id}`, error);
    }
  }
}

/** C3 catch-up signal (reconnected, or the app is visible again). */
export function signalCatchUp(subscriptions: readonly RealtimeSubscriptionRegistration[]): void {
  for (const subscription of subscriptions) {
    try {
      subscription.onCatchUp();
    } catch (error) {
      reportPieceError(`realtime subscription ${subscription.id} catch-up`, error);
    }
  }
}
