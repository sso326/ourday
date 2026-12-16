/**
 * The Festival realtime subscription (frontend-components FestivalRealtime; BR1.6):
 * a messageHidden takes the message out of the frame at once; after a reconnect or
 * coming back to the app the list is read again and a new round starts. The garden mode
 * itself comes through the overlay's garden state (U1).
 */
import type { ServerMessage } from '@contracts/garden-realtime';
import type { RealtimeSubscriptionRegistration } from '@contracts/guest-app-slots';
import type { FrameStore } from './frame-store';

export function createFestivalRealtime(
  id: string,
  store: FrameStore,
): RealtimeSubscriptionRegistration {
  return {
    id,
    types: ['messageHidden'],
    onMessage(message: ServerMessage) {
      if (message.type === 'messageHidden') store.hideMessage(message.payload.messageId);
    },
    onCatchUp() {
      store.catchUp();
    },
  };
}
