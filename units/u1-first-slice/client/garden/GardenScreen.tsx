/**
 * G4 garden: the game view plus the garden channel (W2-W5).
 * - First visit shows "눌러서 움직여요" until the first tap (BR7.3).
 * - NOT_AUTHORIZED / CREDENTIAL_REVOKED reopen /garden (the server clears the cookie).
 * - OPENED_ELSEWHERE shows "다른 창에서 정원을 열었어요" and "여기서 다시 열기" (BR5.3).
 * - C4 pieces: garden layers attach when the view is ready and detach when it goes;
 *   realtime subscriptions get their message types, and a catch-up signal on every
 *   sessionReady after the first and when the app is visible again (C3 catch-up rule).
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { GardenState } from '@contracts/garden-state';
import type { GuestProfile } from '@contracts/guest-identity';
import type { Boot } from '../boot';
import { COPY } from '../copy';
import {
  connectGarden,
  type ConnectionEvent,
  type ConnectionOptions,
} from '../realtime/garden-connection';
import { PieceBoundary } from '../shell/PieceBoundary';
import type { SlotRegistry } from '../shell/slots';
import { attachGardenLayers, deliverToSubscriptions, signalCatchUp } from './garden-pieces';
import { RemoteGuests } from './remote-guests';
import { loadPhaserViewport, type GardenViewport, type GardenViewportFactory } from './viewport';

export interface GardenScreenProps {
  readonly boot: Boot;
  readonly self: GuestProfile;
  readonly firstVisit: boolean;
  readonly adjustedSlots: readonly string[];
  readonly slots: SlotRegistry;
  readonly onGardenState: (update: (current: GardenState | null) => GardenState | null) => void;
  readonly viewportFactory?: GardenViewportFactory;
  readonly connectionOptions?: ConnectionOptions;
  readonly reload?: () => void;
}

export function GardenScreen({
  boot,
  self,
  firstVisit,
  adjustedSlots,
  slots,
  onGardenState,
  viewportFactory = loadPhaserViewport,
  connectionOptions,
  reload = () => window.location.assign('/garden'),
}: GardenScreenProps) {
  const container = useRef<HTMLDivElement>(null);
  const viewport = useRef<GardenViewport | null>(null);
  const [showHint, setShowHint] = useState(firstVisit);
  const [openedElsewhere, setOpenedElsewhere] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [viewFailed, setViewFailed] = useState(false);
  const readyCount = useRef(0);
  const gardenLayers = useSyncExternalStore(
    slots.subscribe,
    () => slots.getSnapshot().gardenLayers,
    () => slots.getSnapshot().gardenLayers,
  );

  useEffect(() => {
    if (openedElsewhere) return;
    const remote = new RemoteGuests(self.guestId);
    let cancelled = false;
    let pending: ConnectionEvent[] = [];
    let detachLayers: () => void = () => undefined;
    slots.setSession({ guestId: self.guestId, connected: false });

    const apply = (event: ConnectionEvent) => {
      const view = viewport.current;
      if (!view) {
        pending.push(event);
        return;
      }
      if (event.type === 'ready') {
        remote.reset(event.snapshot, event.seq);
        view.showGuests(remote.list());
        if (event.gardenState) onGardenState(() => event.gardenState);
        slots.setStatusChip('connected');
        slots.setSession({ guestId: self.guestId, connected: true });
        readyCount.current += 1;
        if (readyCount.current > 1) signalCatchUp(slots.getSnapshot().realtimeSubscriptions);
        return;
      }
      if (event.type === 'closed') {
        slots.setSession({ guestId: self.guestId, connected: false });
        if (event.reason === 'OPENED_ELSEWHERE') setOpenedElsewhere(true);
        else reload();
        return;
      }
      if (event.type === 'dropped') {
        // Reconnecting is added by U2 in the statusChip slot.
        slots.setStatusChip('disconnected');
        slots.setSession({ guestId: self.guestId, connected: false });
        return;
      }
      const m = event.message;
      if (m.type === 'presenceJoined') {
        const change = remote.joined(m.payload, m.seq);
        if (change.type === 'joined') view.addGuest(change.guest);
      } else if (m.type === 'presenceMoved') {
        const change = remote.moved(m.payload.guestId, m.payload.position, m.seq);
        if (change.type === 'moved') view.moveGuest(change.guestId, change.position);
      } else if (m.type === 'presenceLeft') {
        if (remote.left(m.payload.guestId).type === 'left') view.removeGuest(m.payload.guestId);
      } else if (m.type === 'gardenStateChanged') {
        onGardenState((current) => (current ? { ...current, ...m.payload } : current));
      }
      deliverToSubscriptions(slots.getSnapshot().realtimeSubscriptions, m);
    };

    const connection = connectGarden(apply, connectionOptions);
    const element = container.current;
    if (element) {
      viewportFactory(element, {
        self,
        approvedAssetIds: boot.avatars.approvedAssetIds,
        assets: boot.assets,
        onMove: (position) => connection.sendMove(position),
        onFirstTap: () => setShowHint(false),
      })
        .then((view) => {
          if (cancelled) {
            view.destroy();
            return;
          }
          if (attempt > 0) view.resetSelf();
          viewport.current = view;
          detachLayers = attachGardenLayers(view, slots.getSnapshot().gardenLayers);
          const queued = pending;
          pending = [];
          queued.forEach(apply);
        })
        .catch(() => setViewFailed(true));
    }

    return () => {
      cancelled = true;
      connection.close();
      detachLayers();
      viewport.current?.destroy();
      viewport.current = null;
    };
    // Reconnect only on purpose ("여기서 다시 열기"); props are fixed for the page's life.
  }, [attempt, openedElsewhere]);

  useEffect(() => {
    // C3 catch-up rule: coming back to the app re-reads full state in the pieces.
    const onVisibility = () => {
      if (document.visibilityState === 'visible')
        signalCatchUp(slots.getSnapshot().realtimeSubscriptions);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [slots]);

  return (
    <div className="od-garden" data-testid="garden-screen">
      <div
        ref={container}
        className="od-garden-viewport"
        data-testid="garden-viewport"
        aria-label={COPY.gardenName}
        role="application"
      />
      {gardenLayers.map((layer) => {
        const Overlay = layer.overlay;
        return Overlay ? (
          <PieceBoundary key={layer.id} name={`garden layer ${layer.id} overlay`}>
            <Overlay />
          </PieceBoundary>
        ) : null;
      })}
      {viewFailed && (
        <p className="od-garden-notice" role="alert" data-testid="garden-view-failed">
          {COPY.viewFailed}
        </p>
      )}
      {showHint && !openedElsewhere && (
        <p className="od-tap-hint" role="status" data-testid="tap-hint">
          {COPY.tapToMove}
        </p>
      )}
      {adjustedSlots.length > 0 && (
        <p className="od-garden-notice" role="status" data-testid="look-adjusted">
          {COPY.lookAdjusted}
        </p>
      )}
      {openedElsewhere && (
        <div
          className="od-opened-elsewhere"
          role="alertdialog"
          aria-labelledby="od-opened-elsewhere-title"
          data-testid="opened-elsewhere"
        >
          <p id="od-opened-elsewhere-title">{COPY.openedElsewhere}</p>
          <button
            type="button"
            className="od-primary-button"
            data-testid="reopen-here"
            onClick={() => {
              setOpenedElsewhere(false);
              setAttempt((n) => n + 1);
            }}
          >
            {COPY.reopenHere}
          </button>
        </div>
      )}
    </div>
  );
}
