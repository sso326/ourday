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
import { gardenMoodAt } from './garden-atmosphere';
import { WISH_DURATION_MS } from './wish-celebration';
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType } from 'react';
import {
  roomMap,
  otherRoom,
  roomPortal,
  nearRoomPortal,
  nearMemoryPoint,
  nearGardenFountain,
  MEMORY_GALLERY_POINT,
  MEMORY_LETTERS_POINT,
  GARDEN_FOUNTAIN_POINT,
  MEMORY_PHOTO_POINT,
  MEMORY_WALK_SOCKET_PATH,
  GARDEN_RETURN_SOCKET_PATH,
  ROOM_LABELS,
  type GardenRoom,
} from '@contracts/garden-rooms';
import { tileOf, tileCenter, isWalkable } from '@contracts/garden-map';
import type { Position } from '@contracts/garden-realtime';
import type { GardenState } from '@contracts/garden-state';
import { GroupPortrait, rehearsalAvatars } from './GroupPortrait';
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
import { PhotoSouvenir, souvenirAvailable } from './PhotoSouvenir';
import { WeddingThankYou } from './WeddingThankYou';
import { markVisit } from './memory-stamps';
import { GardenMinimap } from './GardenMinimap';
import { RemoteGuests } from './remote-guests';
import type { GardenVariant } from './view-variant';
import {
  loadPhaserViewport,
  type AvatarAnchor,
  type GardenViewport,
  type GardenViewportFactory,
} from './viewport';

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
  const [finaleEnd,setFinaleEnd]=useState(0);
  useEffect(()=>{
    if(!finaleEnd)return;
    const timer=setTimeout(()=>setFinaleEnd(0),Math.max(0,finaleEnd-Date.now()));
    return ()=>clearTimeout(timer);
  },[finaleEnd]);
  const [heartPulse, pulse] = useState(0);
  const roster = useRef<RemoteGuests | null>(null);
  const [bubbleConnected, setBubbleConnected] = useState(false);
  const [room, setRoom] = useState<GardenRoom>('garden');
  const [returning, setReturning] = useState(false);
  const initialPosition =
    returning && room === 'garden' ? roomPortal('garden') : roomMap(room).entryPosition;
  const [mapPosition, setMapPosition] = useState(roomMap('garden').entryPosition);
  const lastPosition = useRef(roomMap('garden').entryPosition);
  const [previousPosition, setPreviousPosition] = useState<Position | null>(null);
  const [roomViewReady, setRoomViewReady] = useState(false);
  type Destination = 'portal' | 'gallery' | 'letters' | 'fountain' | 'photo-zone';
  const [souvenir, setSouvenir] = useState(false);
  const [journey, setJourney] = useState<Destination | null>(null);
  const [transitioning, setTransitioning] = useState<GardenRoom | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const transferFrom = useRef<GardenRoom | null>(null);
  const [wishNotice, setWishNotice] = useState(0);
  const [avatarAnchor, setAvatarAnchor] = useState<AvatarAnchor | null>(null);
  const [mood, setMood] = useState(() => gardenMoodAt(new Date()));
  const ambienceEnabled =
    room === 'memory-walk' || (gardenState ?? boot.gardenState)?.mode === 'normal';
  const ambienceEnabledRef = useRef(ambienceEnabled);
  ambienceEnabledRef.current = ambienceEnabled;
  useEffect(() => {
    const timer = setInterval(() => setMood(gardenMoodAt(new Date())), 60_000);
    return () => clearInterval(timer);
  }, []);
  const wishTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showWish = () => {
    if (self) markVisit(self.guestId, 'fountain');
    if (wishTimer.current !== null) clearTimeout(wishTimer.current);
    setWishNotice((n) => n + 1);
    wishTimer.current = setTimeout(() => setWishNotice(0), WISH_DURATION_MS + 300);
  };
  useEffect(
    () => () => {
      if (wishTimer.current !== null) clearTimeout(wishTimer.current);
    },
    [],
  );
  const hasGallery = slots.getSnapshot().sheets.some((sheet) => sheet.id === 'photos');
  const hasPhotoZone = Boolean(self && souvenirAvailable(boot));
  const hasLetters = slots.getSnapshot().sheets.some((sheet) => sheet.id === 'flower-browse');
  const openGallery = () => {
    if (slots.openSheet('photos', { albumView: true }).ok && self) markVisit(self.guestId, 'album');
  };
  const openLetters = () => slots.openSheet('flower-browse', { messagesOnly: true });
  const destination = otherRoom(room);
  const canTravel = bubbleConnected && roomViewReady && !transitioning;
  const pointFor = (target: Destination): Position =>
    target === 'portal'
      ? roomPortal(room)
      : target === 'gallery'
        ? MEMORY_GALLERY_POINT
        : target === 'letters'
          ? MEMORY_LETTERS_POINT
          : target === 'photo-zone'
            ? MEMORY_PHOTO_POINT
            : GARDEN_FOUNTAIN_POINT;
  const destinationLabel = (target: Destination) =>
    target === 'portal'
      ? ROOM_LABELS[destination]
      : target === 'gallery'
        ? '추억 앨범'
        : target === 'letters'
          ? '축하 우체통'
          : target === 'photo-zone'
            ? '포토존'
            : '소원 분수';
  const isNear = (target: Destination) =>
    target === 'portal'
      ? nearRoomPortal(room, mapPosition)
      : target === 'fountain'
        ? room === 'garden' && nearGardenFountain(mapPosition)
        : nearMemoryPoint(mapPosition, pointFor(target));
  const canTakeSouvenir =
    room === 'memory-walk' && hasPhotoZone && canTravel && !journey && isNear('photo-zone');
  const photoIcon = slots.assetUrl('UI-003', 'icon-photo.png');
  const cancelJourney = () => {
    setJourney(null);
    viewport.current?.stopWalk?.();
  };
  const moveDirection = (dx: number, dy: number) => {
    if (!canTravel) return;
    const tile = tileOf(mapPosition);
    const next = { x: tile.x + dx, y: tile.y + dy };
    if (!isWalkable(roomMap(room), next)) {
      return;
    }
    cancelJourney();
    setPreviousPosition(null);
    setShowHint(false);
    viewport.current?.walkTo?.(tileCenter(next));
  };
  const finishJourney = (target: Destination) => {
    cancelJourney();
    if (target === 'gallery') {
      openGallery();
      return;
    }
    if (target === 'letters') {
      openLetters();
      return;
    }
    if (target === 'fountain') {
      viewport.current?.wish?.();
      return;
    }
    // Arrival should leave the scene visible so guests can watch the couple greet them.
    if (target === 'photo-zone') return;
    transferFrom.current = room;
    setTransitioning(destination);
    setRoomError(null);
    slots.setRoom(destination);
    setWishNotice(0);
    setBubbleConnected(false);
    setRoomViewReady(false);
    setShowHint(false);
    setReturning(destination === 'garden');
    setMapPosition(
      destination === 'garden' ? roomPortal('garden') : roomMap(destination).entryPosition,
    );
    setAvatarAnchor(null);
    setRoom(destination);
  };
  const startJourney = (target: Destination) => {
    if (!canTravel || (target === 'fountain' && room !== 'garden')) return;
    setRoomError(null);
    setPreviousPosition(null);
    setShowHint(false);
    if (isNear(target)) finishJourney(target);
    else {
      setJourney(target);
      viewport.current?.walkTo?.(pointFor(target));
    }
  };
  const portalAction = useRef(() => startJourney('portal'));
  portalAction.current = () => startJourney('portal');
  const openDestination = useRef(startJourney);
  openDestination.current = startJourney;
  useEffect(() => {
    if (journey && canTravel && isNear(journey)) finishJourney(journey);
    // Arrival is determined only from the current reported avatar position.
  }, [journey, mapPosition, canTravel]);
  useEffect(() => {
    if (transitioning && bubbleConnected && roomViewReady) {
      transferFrom.current = null;
      setTransitioning(null);
    }
  }, [transitioning, bubbleConnected, roomViewReady]);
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
    roster.current = remote;
    const rehearsal = venue && ['localhost','127.0.0.1','ourday-preview.fly.dev'].includes(location.hostname) &&
      new URLSearchParams(location.search).get('rehearsal') === '1';
    setRoomViewReady(false);
    lastPosition.current = initialPosition;
    setPreviousPosition(null);
    let cancelled = false;
    let pending: ConnectionEvent[] = [];
    let detachLayers: () => void = () => undefined;
    slots.setSession({ guestId: selfId, connected: false });
    let connection: GardenConnection | null = null;
    let connectionId = 0;
    let opened = false;
    let viewReady = false;
    let firstOpenTimer: ReturnType<typeof setTimeout> | null = null;

    const failTransfer = (): boolean => {
      const from = transferFrom.current;
      if (!from) return false;
      transferFrom.current = null;
      setTransitioning(null);
      setRoomError(`${ROOM_LABELS[room]}에 연결하지 못했어요. 다시 시도해 주세요.`);
      setJourney(null);
      setBubbleConnected(false);
      setRoomViewReady(false);
      slots.setRoom(from);
      setReturning(from === 'garden');
      setMapPosition(from === 'garden' ? roomPortal('garden') : roomMap(from).entryPosition);
      setRoom(from);
      return true;
    };
    const clearFirstTimerIfReady = () => {
      if (opened && viewReady && firstOpenTimer !== null) {
        clearTimeout(firstOpenTimer);
        firstOpenTimer = null;
      }
    };
    const applyToView = (event: ConnectionEvent) => {
      const view = viewport.current;
      if (!view) {
        pending.push(event);
        return;
      }
      if (event.type === 'ready') {
        // Catch-up after (re)connecting: redraw others from the snapshot (C3, U2 BR7.4).
        setFinaleEnd(0);
        remote.reset(event.snapshot, event.seq);
        view.showGuests(rehearsal ? rehearsalAvatars.map((avatar,i)=>({
            guestId:'sample-'+i,nickname:'하객 '+(i+1),avatar,seq:0,
            position:{x:roomMap('garden').entryPosition.x+(i%2?1:-1)*(72+Math.floor(i/2)*35),y:roomMap('garden').entryPosition.y-48}
          })) : remote.list());
        const own = event.snapshot.guests.find((guest) => guest.guestId === selfId);
        if (own) {
          view.updateAvatar?.(own.guestId, own.avatar);
          onSelfAvatarChanged?.(own.avatar);
        }
        return;
      }
      if (event.type !== 'message') return;
      const m = event.message;
      if (rehearsal && m.type.startsWith('presence')) return;
      if(m.type==='weddingFinale' && !rehearsal){
        setFinaleEnd(Date.now()+m.payload.remainingMs);
      } else if (m.type === 'presenceJoined') {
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
        if (m.payload.text === '💗') pulse(n => n + 1);
        if (!venue) view.showBubble?.(m.payload.guestId, m.payload.text);
      } else if (m.type === 'gardenStateChanged') {
        if(m.payload.mode !== 'normal')setFinaleEnd(0);
        onGardenState((current) =>
          current
            ? {
                ...current,
                ...m.payload,
                festivalEndedAt:
                  m.payload.festivalEndedAt === undefined
                    ? current.festivalEndedAt
                    : m.payload.festivalEndedAt,
              }
            : current,
        );
      }
      deliverToSubscriptions(slots.getSnapshot().realtimeSubscriptions, m);
    };

    const handlerFor = (id: number) => (event: ConnectionEvent) => {
      if (cancelled || id !== connectionId) return; // a connection we already replaced
      if (event.type === 'closed') {
        setBubbleConnected(false);
        slots.setSession({ guestId: selfId, connected: false });
        if (event.reason === 'OPENED_ELSEWHERE') setOpenedElsewhere(true);
        else if (event.reason === 'GARDEN_FULL' && failTransfer()) return;
        else if (event.reason === 'GARDEN_FULL' && GardenFull) setGardenFull(true);
        else reload();
        return;
      }
      if (event.type === 'dropped') {
        setJourney(null);
        viewport.current?.stopWalk?.();
        setBubbleConnected(false);
        slots.setSession({ guestId: selfId, connected: false });
        if (reconnect) reconnect.dropped();
        // Without U2 the chip only says the connection is gone.
        else slots.setStatusChip('disconnected');
        return;
      }
      if (event.type === 'ready') {
        if (opened) {
          // The server starts a fresh presence at the entrance. Offer a real walk back;
          // never teleport or send an unvalidated position to the server.
          const old = lastPosition.current;
          const oldTile = tileOf(old);
          const entryTile = tileOf(initialPosition);
          if (
            !venue &&
            isWalkable(roomMap(room), oldTile) &&
            (oldTile.x !== entryTile.x || oldTile.y !== entryTile.y)
          ) {
            setPreviousPosition(tileCenter(oldTile));
          }
          viewport.current?.resetSelf();
          lastPosition.current = initialPosition;
          setMapPosition(initialPosition);
        }
        opened = true;
        setBubbleConnected(!venue);
        clearFirstTimerIfReady();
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
        venue
          ? { path: VENUE_SOCKET_PATH, ...connectionOptions }
          : room === 'memory-walk'
            ? { ...connectionOptions, path: MEMORY_WALK_SOCKET_PATH }
            : returning
              ? { ...connectionOptions, path: GARDEN_RETURN_SOCKET_PATH }
              : connectionOptions,
      );
    };
    reconnectNow.current = () => {
      if (!cancelled) open();
    };
    open();
    sendBubble.current = (text) => connection?.sendBubble(text);

    if (onLoadFailed || transferFrom.current) {
      firstOpenTimer = setTimeout(() => {
        if ((!opened || !viewReady) && !cancelled && !failTransfer()) onLoadFailed?.();
      }, extensions?.firstOpenTimeoutMs ?? FIRST_OPEN_TIMEOUT_MS);
    }

    const element = container.current;
    if (element) {
      viewportFactory(element, {
        variant,
        room,
        initialPosition,
        mood,
        ambientEnabled: ambienceEnabledRef.current,
        onPortal: () => portalAction.current(),
        self: venue ? null : self,
        approvedAssetIds: boot.avatars.approvedAssetIds,
        assets: boot.assets,
        // While reconnecting the own avatar still moves; nothing is sent (U2 BR7.1).
        onMove: (position) => {
          connection?.sendMove(position);
          if (!cancelled) {
            lastPosition.current = position;
            setMapPosition(position);
          }
        },
        onFirstTap: () => setShowHint(false),
        onAvatarAnchor: (anchor) => {
          if (!cancelled) setAvatarAnchor(anchor);
        },
        onManualWalk: () => {
          setJourney(null);
          setPreviousPosition(null);
          setShowHint(false);
        },
        ...(room === 'memory-walk' && hasGallery
          ? { onGallery: () => openDestination.current('gallery') }
          : {}),
        ...(room === 'memory-walk' && hasLetters
          ? { onLetters: () => openDestination.current('letters') }
          : {}),
        ...(room === 'garden' && !venue
          ? { onFountain: () => openDestination.current('fountain'), onWish: showWish }
          : {}),
        ...(room === 'memory-walk' && hasPhotoZone
          ? { onPhotoZone: () => openDestination.current('photo-zone') }
          : {}),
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
          view.setMood?.(gardenMoodAt(new Date()), ambienceEnabledRef.current);
          if (room === 'garden')
            detachLayers = attachGardenLayers(view, slots.getSnapshot().gardenLayers);
          viewReady = true;
          clearFirstTimerIfReady();
          setRoomViewReady(true);
          const queued = pending;
          pending = [];
          queued.forEach(applyToView);
        })
        .catch(() => {
          if (cancelled) return;
          if (failTransfer()) return;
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

  useEffect(() => {
    viewport.current?.setMood?.(mood, ambienceEnabled);
  }, [mood, ambienceEnabled]);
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
      data-daypart={venue ? 'daylight' : mood}
      data-testid="garden-screen"
    >
      <div
        ref={container}
        className="od-garden-viewport"
        data-testid="garden-viewport"
        aria-label={room === 'garden' ? COPY.gardenName : ROOM_LABELS[room]}
        role="application"
        tabIndex={venue ? undefined : 0}
        onKeyDown={(event) => {
          if (venue) return;
          const directions: Record<string, [number, number]> = {
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
          };
          const step = directions[event.key];
          if (step) {
            event.preventDefault();
            moveDirection(...step);
          }
        }}
      />
      {!venue && !openedElsewhere && !gardenFull && !viewFailed && (
        <>
          <GardenMinimap
            position={mapPosition}
            room={room}
            onPortal={canTravel ? () => startJourney('portal') : undefined}
            portalLabel={room === 'garden' ? '추억 산책로 입장' : '웨딩정원으로 돌아가기'}
            hasGallery={room === 'memory-walk' && hasGallery}
            hasLetters={room === 'memory-walk' && hasLetters}
            hasPhotoZone={room === 'memory-walk' && hasPhotoZone}
            assetUrl={(id, file) =>
              boot.assets.some((a) => a.id === id) ? slots.assetUrl(id, file) : undefined
            }
            destinations={
              room === 'memory-walk'
                ? [
                    ...(hasGallery
                      ? [
                          {
                            label: '추억 앨범',
                            icon: 'album' as const,
                            action: canTravel ? () => startJourney('gallery') : undefined,
                          },
                        ]
                      : []),
                    ...(hasLetters
                      ? [
                          {
                            label: '축하 우체통',
                            icon: 'letter' as const,
                            action: canTravel ? () => startJourney('letters') : undefined,
                          },
                        ]
                      : []),
                    ...(hasPhotoZone
                      ? [
                          {
                            label: '포토존',
                            icon: 'photo' as const,
                            action: canTravel ? () => startJourney('photo-zone') : undefined,
                          },
                        ]
                      : []),
                  ]
                : [
                    {
                      label: '소원 분수',
                      icon: 'fountain' as const,
                      action: canTravel ? () => startJourney('fountain') : undefined,
                    },
                  ]
            }
            journeyLabel={journey ? `${destinationLabel(journey)} 이동 중…` : undefined}
            onCancelJourney={cancelJourney}
          />
          {room === 'memory-walk' &&
            overlayState?.mode === 'festival' &&
            !transitioning &&
            !roomError &&
            !previousPosition && (
              <aside className="od-festival-return" aria-label="축제 안내">
                <p role="status">
                  <span aria-hidden="true">✦</span> 웨딩정원에서 축제가 시작됐어요!
                </p>
                <button
                  type="button"
                  className="od-pill-button"
                  disabled={!canTravel || journey === 'portal'}
                  onClick={() => startJourney('portal')}
                >
                  {journey === 'portal' ? '웨딩정원으로 이동 중…' : '축제에 함께하기'}
                </button>
              </aside>
            )}
          {overlayState?.mode === 'normal' &&
            overlayState.festivalEndedAt &&
            self &&
            !transitioning &&
            !roomError &&
            !previousPosition && (
              <WeddingThankYou
                key={`${self.guestId}:${overlayState.festivalEndedAt}`}
                guestId={self.guestId}
                endedAt={overlayState.festivalEndedAt}
              />
            )}
          {transitioning && (
            <div className="od-room-feedback" role="status" data-testid="room-transition">
              {' '}
              {ROOM_LABELS[transitioning]} 연결 중…
            </div>
          )}
          {previousPosition && canTravel && !roomError && (
            <div className="od-room-feedback od-return-position" role="status">
              <p>다시 연결되어 입구에서 시작했어요.</p>
              <button
                type="button"
                className="od-pill-button"
                onClick={() => {
                  cancelJourney();
                  viewport.current?.walkTo?.(previousPosition);
                  setPreviousPosition(null);
                }}
              >
                이전 위치로 이동
              </button>
              <button
                type="button"
                className="od-link-button"
                onClick={() => setPreviousPosition(null)}
              >
                닫기
              </button>
            </div>
          )}
          {roomError && (
            <div
              className="od-room-feedback od-room-feedback-error"
              role="alert"
              data-testid="room-error"
            >
              <p>{roomError}</p>
              <button
                type="button"
                className="od-pill-button"
                disabled={!canTravel}
                onClick={() => startJourney('portal')}
              >
                다시 이동하기
              </button>
              <button type="button" className="od-link-button" onClick={() => setRoomError(null)}>
                닫기
              </button>
            </div>
          )}
          {room === 'garden' && wishNotice > 0 && (
            <p key={wishNotice} className="od-wish-notice" role="status">
              두 사람의 행복을 응원해요 ♡
            </p>
          )}
          {canTakeSouvenir && !souvenir && (
            <button
              type="button"
              className="od-photo-zone-action"
              onClick={() => {
                cancelJourney();
                setSouvenir(true);
              }}
            >
              {photoIcon && (
                <img className="od-pixel" src={photoIcon} width={32} height={32} alt="" />
              )}
              기념사진 찍기
            </button>
          )}
          {souvenir && self && room === 'memory-walk' && (
            <PhotoSouvenir boot={boot} guest={self} close={() => setSouvenir(false)} />
          )}
          <BubbleComposer
            anchor={avatarAnchor}
            connected={bubbleConnected}
            onOpen={cancelJourney}
            send={(text) => sendBubble.current(text)}
            reactionUrl={(file) => slots.assetUrl('INT-006', file)}
            frameUrl={slots.assetUrl('INT-005', 'bubble-frame.png')}
            tailUrl={slots.assetUrl('INT-005', 'bubble-tail.png')}
          />
        </>
      )}
      {overlayState &&
        room === 'garden' &&
        gardenLayers.map((layer) => {
          const Overlay = layer.overlay;
          return Overlay ? (
            <PieceBoundary key={layer.id} name={`garden layer ${layer.id} overlay`}>
              <Overlay gardenState={overlayState} heartPulse={heartPulse} finale={finaleEnd>0 && overlayState.mode==='normal' && !!overlayState.festivalEndedAt}
                {...(bubbleConnected && self ? { sendHeart: () => sendBubble.current('💗') } : {})}
                portrait={(demo) => <GroupPortrait boot={boot} demo={demo} venue={venue}
                  avatars={[...(self ? [self.avatar] : []), ...(roster.current?.list() ?? []).map(g => g.avatar)]} />}
              />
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
