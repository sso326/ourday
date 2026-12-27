/**
 * G4 garden: the game view plus the garden channel (W2-W5).
 * - First visit shows "눌러서 움직여요" until the first tap (BR7.3).
 * - NOT_AUTHORIZED / CREDENTIAL_REVOKED reopen /garden (the server clears the cookie).
 * - OPENED_ELSEWHERE shows "다른 창에서 정원을 열었어요" and "여기서 다시 열기" (BR5.3).
 * - C4 pieces: garden layers attach when the view is ready and detach when it goes;
 *   realtime subscriptions get their message types, and a catch-up signal on every
 *   sessionReady after the first and when the app is visible again (C3 catch-up rule).
 *
 * U2 pieces ([Q5] A), all optional and handed in through `extensions` so U1 never
 * imports the U2 folder:
 * - a plain drop goes to U2's reconnect controller, which reopens the connection
 *   (`reconnect`) and sets the reconnecting/disconnected chip (C4); the game view
 *   stays and catches up from the next sessionReady (U2 BR7.1~BR7.4);
 * - GARDEN_FULL shows U2's G7 instead of reopening the page (U2 BR6.3);
 * - with `onLoadFailed`, no first sessionReady within 10 s, or a game view that
 *   cannot load, hands over to G8 (U2 BR1.6 c, d).
 * Without extensions the U1 behaviour is unchanged.
 *
 * C4 layer overlays get `{ gardenState }` (C4 change for U6) once the garden state is known:
 * the one handed in, else the page's boot state. They are drawn again when it changes.
 *
 * Venue variant (U6 functional design [Q5] A, BR3.3; started by VenueGarden.tsx): no own
 * avatar, a fixed whole-garden camera, no walking and no tap hint, connected to
 * /admin/ws/garden. Other guests, C4 layers and realtime subscriptions work as for guests.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType } from 'react';
import { roomMap, otherRoom, roomPortal, nearRoomPortal, nearMemoryGallery, nearMemoryPoint, MEMORY_LETTERS_POINT, MEMORY_FOUNTAIN_POINT, MEMORY_WALK_SOCKET_PATH, GARDEN_RETURN_SOCKET_PATH, ROOM_LABELS, type GardenRoom } from '@contracts/garden-rooms';
import type { GardenState } from '@contracts/garden-state';
import type { StatusChipState } from '@contracts/guest-app-slots';
import type { AvatarConfig, GuestProfile } from '@contracts/guest-identity';
import type { Boot } from '../boot';
import { COPY } from '../copy';
import {
  connectGarden,
  VENUE_SOCKET_PATH,
  type ConnectionEvent,
  type ConnectionOptions,
  type GardenConnection,
} from '../realtime/garden-connection';
import { PieceBoundary } from '../shell/PieceBoundary';
import type { SlotRegistry } from '../shell/slots';
import { attachGardenLayers, deliverToSubscriptions, signalCatchUp } from './garden-pieces';
import { BubbleComposer } from './BubbleComposer';
import { GardenMinimap } from './GardenMinimap';
import { RemoteGuests } from './remote-guests';
import type { GardenVariant } from './view-variant';
import { loadPhaserViewport, type GardenViewport, type GardenViewportFactory } from './viewport';

/** U2 BR1.6 d: the first connection must open within 10 s. */
export const FIRST_OPEN_TIMEOUT_MS = 10_000;

/** What a reconnect controller (U2) needs from the garden screen. */
export interface GardenReconnectHooks {
  /** Closes the current connection (if any) and opens a new one. */
  reconnect(): void;
  setStatusChip(state: StatusChipState): void;
}

/** A reconnect controller (U2): told about drops and readiness, shows its own view. */
export interface GardenReconnect {
  connected(): void;
  dropped(): void;
  /** Stops timers and listeners; the controller may be used again afterwards. */
  dispose(): void;
  /** Status pieces over the garden (G6 sheet, "다시 연결됐어요"). */
  readonly View: ComponentType<{ readonly gardenState: GardenState | null }>;
}

export interface GardenFullProps {
  readonly gardenState: GardenState | null;
  /** Tries to enter again (the screen counts down itself). */
  readonly onRetry: () => void;
}

export interface GardenExtensions {
  readonly createReconnect?: (hooks: GardenReconnectHooks) => GardenReconnect;
  readonly GardenFull?: ComponentType<GardenFullProps>;
  readonly firstOpenTimeoutMs?: number;
}

export interface GardenScreenProps {
  readonly boot: Boot;
  /** The guest; null only in the venue variant, which has no own avatar. */
  readonly self: GuestProfile | null;
  /** 'guest' when left out. */
  readonly variant?: GardenVariant;
  readonly firstVisit: boolean;
  readonly adjustedSlots: readonly string[];
  readonly slots: SlotRegistry;
  readonly onSelfAvatarChanged?: (avatar: AvatarConfig) => void;
  readonly onGardenState: (update: (current: GardenState | null) => GardenState | null) => void;
  readonly viewportFactory?: GardenViewportFactory;
  readonly connectionOptions?: ConnectionOptions;
  readonly reload?: () => void;
  /** Current garden state, handed to U2 views (read only). */
  readonly gardenState?: GardenState | null;
  readonly extensions?: GardenExtensions;
  /** Given only when a G8 screen exists (U2). */
  readonly onLoadFailed?: () => void;
}

export function GardenScreen({
  boot,
  self,
  variant = 'guest',
  firstVisit,
  adjustedSlots,
  slots,
  onGardenState,
  onSelfAvatarChanged,
  viewportFactory = loadPhaserViewport,
  connectionOptions,
  reload = () => window.location.assign(variant === 'venue' ? '/admin/venue' : '/garden'),
  gardenState = null,
  extensions,
  onLoadFailed,
}: GardenScreenProps) {
  const container = useRef<HTMLDivElement>(null);
  const viewport = useRef<GardenViewport | null>(null);
  const venue = variant === 'venue';
  const [showHint, setShowHint] = useState(firstVisit && !venue);
  const [openedElsewhere, setOpenedElsewhere] = useState(false);
  const [gardenFull, setGardenFull] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [viewFailed, setViewFailed] = useState(false);
  const readyCount = useRef(0);
  const [bubbleConnected, setBubbleConnected] = useState(false);
  const [room, setRoom] = useState<GardenRoom>('garden');
  const [returning, setReturning] = useState(false);
  const initialPosition = returning && room === 'garden' ? roomPortal('garden') : roomMap(room).entryPosition;
  const [mapPosition, setMapPosition] = useState(roomMap('garden').entryPosition);
  const [roomViewReady, setRoomViewReady] = useState(false);
  const [wishNotice, setWishNotice] = useState(0);
  const wishTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showWish = () => {
    if (wishTimer.current !== null) clearTimeout(wishTimer.current);
    setWishNotice((n) => n + 1);
    wishTimer.current = setTimeout(() => setWishNotice(0), 2500);
  };
  useEffect(() => () => { if (wishTimer.current !== null) clearTimeout(wishTimer.current); }, []);
  const hasGallery = slots.getSnapshot().sheets.some((sheet) => sheet.id === 'photos');
  const hasLetters = slots.getSnapshot().sheets.some((sheet) => sheet.id === 'flower-browse');
  const openGallery = () => slots.openSheet('photos', { albumView: true });
  const openLetters = () => slots.openSheet('flower-browse', { messagesOnly: true });
  const nearLetters = nearMemoryPoint(mapPosition, MEMORY_LETTERS_POINT);
  const nearFountain = nearMemoryPoint(mapPosition, MEMORY_FOUNTAIN_POINT);
  const portalNear = nearRoomPortal(room, mapPosition);
  const destination = otherRoom(room);
  const canTravel = bubbleConnected && roomViewReady;
  const travel = () => {
    if (!canTravel) return;
    if (!portalNear) {
      viewport.current?.walkTo?.(roomPortal(room));
      setShowHint(false);
      return;
    }
    slots.setRoom(destination);
    setWishNotice(0);
    setBubbleConnected(false);
    setRoomViewReady(false);
    setShowHint(false);
    setReturning(destination === 'garden');
    setMapPosition(destination === 'garden' ? roomPortal('garden') : roomMap(destination).entryPosition);
    setRoom(destination);
  };
  const portalAction = useRef(travel);
  portalAction.current = travel;
  const sendBubble = useRef<(text: string) => void>(() => undefined);
  const gardenLayers = useSyncExternalStore(
    slots.subscribe,
    () => slots.getSnapshot().gardenLayers,
    () => slots.getSnapshot().gardenLayers,
  );
  const reconnectNow = useRef<() => void>(() => undefined);
  const reconnectRef = useRef<GardenReconnect | null>(null);
  if (reconnectRef.current === null && extensions?.createReconnect) {
    reconnectRef.current = extensions.createReconnect({
      reconnect: () => reconnectNow.current(),
      setStatusChip: (state) => slots.setStatusChip(state),
    });
  }
  const GardenFull = extensions?.GardenFull;

  useEffect(() => {
    if (openedElsewhere || gardenFull) return;
    const reconnect = reconnectRef.current;
    const selfId = venue ? null : (self?.guestId ?? null);
    const remote = new RemoteGuests(selfId);
    setRoomViewReady(false);
    let cancelled = false;
    let pending: ConnectionEvent[] = [];
    let detachLayers: () => void = () => undefined;
    slots.setSession({ guestId: selfId, connected: false });
    let connection: GardenConnection | null = null;
    let connectionId = 0;
    let opened = false;
    let firstOpenTimer: ReturnType<typeof setTimeout> | null = null;

    const applyToView = (event: ConnectionEvent) => {
      const view = viewport.current;
      if (!view) {
        pending.push(event);
        return;
      }
      if (event.type === 'ready') {
        // Catch-up after (re)connecting: redraw others from the snapshot (C3, U2 BR7.4).
        remote.reset(event.snapshot, event.seq);
        view.showGuests(remote.list());
        const own = event.snapshot.guests.find((guest) => guest.guestId === selfId);
        if (own) {
          view.updateAvatar?.(own.guestId, own.avatar);
          onSelfAvatarChanged?.(own.avatar);
        }
        return;
      }
      if (event.type !== 'message') return;
      const m = event.message;
      if (m.type === 'presenceJoined') {
        const change = remote.joined(m.payload, m.seq);
        if (change.type === 'joined') view.addGuest(change.guest);
      } else if (m.type === 'presenceAvatarChanged') {
        const { guestId, avatar } = m.payload;
        if (guestId === selfId) {
          view.updateAvatar?.(guestId, avatar);
          onSelfAvatarChanged?.(avatar);
        } else if (remote.avatarChanged(guestId, avatar, m.seq)) {
          view.updateAvatar?.(guestId, avatar);
        }
      } else if (m.type === 'presenceMoved') {
        const change = remote.moved(m.payload.guestId, m.payload.position, m.seq);
        if (change.type === 'moved') view.moveGuest(change.guestId, change.position);
      } else if (m.type === 'presenceLeft') {
        if (remote.left(m.payload.guestId).type === 'left') view.removeGuest(m.payload.guestId);
      } else if (m.type === 'presenceBubble') {
        view.showBubble?.(m.payload.guestId, m.payload.text);
      } else if (m.type === 'gardenStateChanged') {
        onGardenState((current) => (current ? { ...current, ...m.payload } : current));
      }
      deliverToSubscriptions(slots.getSnapshot().realtimeSubscriptions, m);
    };

    const handlerFor = (id: number) => (event: ConnectionEvent) => {
      if (cancelled || id !== connectionId) return; // a connection we already replaced
      if (event.type === 'closed') {
        setBubbleConnected(false);
        slots.setSession({ guestId: selfId, connected: false });
        if (event.reason === 'OPENED_ELSEWHERE') setOpenedElsewhere(true);
        else if (event.reason === 'GARDEN_FULL' && GardenFull) setGardenFull(true);
        else reload();
        return;
      }
      if (event.type === 'dropped') {
        setBubbleConnected(false);
        slots.setSession({ guestId: selfId, connected: false });
        if (reconnect) reconnect.dropped();
        // Without U2 the chip only says the connection is gone.
        else slots.setStatusChip('disconnected');
        return;
      }
      if (event.type === 'ready') {
        if (opened) {
          viewport.current?.resetSelf();
          setMapPosition(initialPosition);
        }
        opened = true;
        setBubbleConnected(!venue);
        if (firstOpenTimer !== null) clearTimeout(firstOpenTimer);
        if (event.gardenState) onGardenState(() => event.gardenState);
        slots.setStatusChip('connected');
        slots.setSession({ guestId: selfId, connected: true });
        readyCount.current += 1;
        // A sessionReady after the first is a reconnect: pieces catch up (C3).
        if (readyCount.current > 1) signalCatchUp(slots.getSnapshot().realtimeSubscriptions);
        reconnect?.connected();
      }
      applyToView(event);
    };

    const open = () => {
      connection?.close();
      connectionId += 1;
      // The venue screen uses its own path, where only the venue check runs (BR3.2).
      connection = connectGarden(
        handlerFor(connectionId),
        venue ? { path: VENUE_SOCKET_PATH, ...connectionOptions } :
          room === 'memory-walk' ? { ...connectionOptions, path: MEMORY_WALK_SOCKET_PATH } :
          returning ? { ...connectionOptions, path: GARDEN_RETURN_SOCKET_PATH } : connectionOptions,
      );
    };
    reconnectNow.current = () => {
      if (!cancelled) open();
    };
    open();
    sendBubble.current = (text) => connection?.sendBubble(text);

    if (onLoadFailed) {
      firstOpenTimer = setTimeout(() => {
        if (!opened && !cancelled) {
          if (room === 'memory-walk') {
            slots.setRoom('garden');
            setReturning(false);
            setMapPosition(roomMap('garden').entryPosition);
            setRoom('garden');
          } else onLoadFailed();
        }
      }, extensions?.firstOpenTimeoutMs ?? FIRST_OPEN_TIMEOUT_MS);
    }

    const element = container.current;
    if (element) {
      viewportFactory(element, {
        variant,
        room,
        initialPosition,
        onPortal: () => portalAction.current(),
        self: venue ? null : self,
        approvedAssetIds: boot.avatars.approvedAssetIds,
        assets: boot.assets,
        // While reconnecting the own avatar still moves; nothing is sent (U2 BR7.1).
        onMove: (position) => {
          connection?.sendMove(position);
          if (!cancelled) setMapPosition(position);
        },
        onFirstTap: () => setShowHint(false),
        ...(room === 'memory-walk' && hasGallery ? { onGallery: openGallery } : {}),
        ...(room === 'memory-walk' && hasLetters ? { onLetters: openLetters } : {}),
        ...(room === 'memory-walk' ? { onWish: showWish } : {}),
      })
        .then((view) => {
          if (cancelled) {
            view.destroy();
            return;
          }
          if (attempt > 0) {
            view.resetSelf();
            setMapPosition(initialPosition);
          }
          viewport.current = view;
          if (room === 'garden') detachLayers = attachGardenLayers(view, slots.getSnapshot().gardenLayers);
          setRoomViewReady(true);
          const queued = pending;
          pending = [];
          queued.forEach(applyToView);
        })
        .catch(() => {
          if (cancelled) return;
          if (room === 'memory-walk') {
            slots.setRoom('garden');
            setReturning(false);
            setMapPosition(roomMap('garden').entryPosition);
            setRoom('garden');
            return;
          }
          setViewFailed(true);
          onLoadFailed?.();
        });
    }

    return () => {
      cancelled = true;
      if (firstOpenTimer !== null) clearTimeout(firstOpenTimer);
      reconnectNow.current = () => undefined;
      sendBubble.current = () => undefined;
      reconnect?.dispose();
      connection?.close();
      detachLayers();
      viewport.current?.destroy();
      viewport.current = null;
    };
    // Reconnect only on purpose ("여기서 다시 열기", G7 retry); props are fixed for the page's life.
  }, [attempt, openedElsewhere, gardenFull, room, returning]);

  const ReconnectView = reconnectRef.current?.View;
  // Overlays need a garden state; until one is known (no boot state yet) they wait.
  const overlayState = gardenState ?? boot.gardenState;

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
    <div
      className="od-garden"
      data-mode={overlayState?.mode ?? 'normal'}
      data-room={room}
      data-testid="garden-screen"
    >
      <div
        ref={container}
        className="od-garden-viewport"
        data-testid="garden-viewport"
        aria-label={room === 'garden' ? COPY.gardenName : ROOM_LABELS[room]}
        role="application"
      />
      {!venue && !openedElsewhere && !gardenFull && !viewFailed && (
        <>
          <GardenMinimap
            position={mapPosition}
            room={room}
            onPortal={canTravel ? travel : undefined}
            portalLabel={portalNear ? (room === 'garden' ? '추억 산책로 입장' : '웨딩정원으로 돌아가기') : (room === 'garden' ? '산책로 입구로 이동' : '정원 입구로 이동')}
            hasGallery={room === 'memory-walk' && hasGallery}
            hasLetters={room === 'memory-walk' && hasLetters}
          />
          {room === 'memory-walk' && (
            <>
              {hasGallery && nearMemoryGallery(mapPosition) && <button type="button" className="od-gallery-interaction" onClick={openGallery}>추억 앨범 보기</button>}
              {hasLetters && nearLetters && <button type="button" className="od-gallery-interaction" onClick={openLetters}>축하 편지 읽기</button>}
              {nearFountain && <button type="button" className="od-gallery-interaction" onClick={() => viewport.current?.wish?.()}>소원 빌기</button>}
              {wishNotice > 0 && <p key={wishNotice} className="od-wish-notice" role="status">두 사람의 행복을 응원해요 ♡</p>}
            </>
          )}
          <BubbleComposer connected={bubbleConnected} send={(text) => sendBubble.current(text)} reactionUrl={(file) => slots.assetUrl('INT-006', file)} />
        </>
      )}
      {overlayState && room === 'garden' &&
        gardenLayers.map((layer) => {
          const Overlay = layer.overlay;
          return Overlay ? (
            <PieceBoundary key={layer.id} name={`garden layer ${layer.id} overlay`}>
              <Overlay gardenState={overlayState} />
            </PieceBoundary>
          ) : null;
        })}
      {viewFailed && (
        <p className="od-garden-notice" role="alert" data-testid="garden-view-failed">
          {COPY.viewFailed}
        </p>
      )}
      {showHint && !openedElsewhere && !gardenFull && (
        <p className="od-tap-hint" role="status" data-testid="tap-hint">
          {COPY.tapToMove}
        </p>
      )}
      {adjustedSlots.length > 0 && (
        <p className="od-garden-notice" role="status" data-testid="look-adjusted">
          {COPY.lookAdjusted}
        </p>
      )}
      {ReconnectView && !gardenFull && <ReconnectView gardenState={gardenState} />}
      {gardenFull && GardenFull && (
        <GardenFull
          gardenState={gardenState}
          onRetry={() => {
            setGardenFull(false);
            setAttempt((n) => n + 1);
          }}
        />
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
