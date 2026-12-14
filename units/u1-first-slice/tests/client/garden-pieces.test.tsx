/**
 * GardenScreen running other Units' C4 pieces: garden layers, realtime subscriptions,
 * the catch-up signal and the guest session. A broken piece never stops the garden.
 */
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tile } from '@contracts/garden-map';
import type { GardenTapResult, RealtimeSubscriptionRegistration } from '@contracts/guest-app-slots';
import { GardenScreen } from '../../client/garden/GardenScreen';
import type {
  GardenLayerSurface,
  GardenViewport,
  GardenViewportFactory,
  TapInterceptor,
} from '../../client/garden/viewport';
import type { SocketLike } from '../../client/realtime/garden-connection';
import { createSlotRegistry, type SlotRegistry } from '../../client/shell/slots';
import { bootWith, MINJI } from './fixtures';

afterEach(cleanup);
beforeEach(() => {
  // Broken pieces are logged on purpose in these tests.
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

class FakeSocket implements SocketLike {
  readyState = 0;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  send() {}
  close() {}
  open() {
    this.readyState = 1;
    this.onopen?.({});
  }
  receive(payload: unknown) {
    this.onmessage?.({ data: JSON.stringify(payload) });
  }
  drop() {
    this.readyState = 3;
    this.onclose?.({});
  }
}

const AT = '2027-01-05T03:00:00.000Z';
const ready = (seq: number) => ({
  type: 'sessionReady',
  seq,
  sentAt: AT,
  payload: {
    self: { role: 'guest', guestId: MINJI.guestId },
    snapshot: { count: 0, guests: [] },
    gardenState: null,
  },
});
const flowerPlanted = {
  type: 'flowerPlanted',
  seq: 3,
  sentAt: AT,
  payload: {
    flowerId: 'flower-1',
    spotId: 't16-12',
    tileX: 16,
    tileY: 12,
    guestId: 'guest-junho',
    nickname: '준호',
    message: null,
  },
};
const messageHidden = {
  type: 'messageHidden',
  seq: 4,
  sentAt: AT,
  payload: { messageId: 'message-1', flowerId: 'flower-1' },
};
const stateChanged = {
  type: 'gardenStateChanged',
  seq: 5,
  sentAt: AT,
  payload: {
    mode: 'memory',
    photoUploadsOpen: false,
    modeChangedAt: AT,
    undoableUntil: null,
  },
};

/** A fake view with the C4 layer surface, recording what layers do. */
function layeredViewport() {
  const calls: string[] = [];
  let interceptor: TapInterceptor | null = null;
  const surface: GardenLayerSurface = {
    createHost: (layerId) => ({
      showSprite: (key) => {
        calls.push(`sprite:${layerId}:${key}`);
        return true;
      },
      showMark: (key) => calls.push(`mark:${layerId}:${key}`),
      showLabel: (key) => calls.push(`label:${layerId}:${key}`),
      remove: (key) => calls.push(`remove:${layerId}:${key}`),
      clear: () => calls.push(`clear:${layerId}`),
      focusTile: () => calls.push(`focus:${layerId}`),
      dispose: () => calls.push(`dispose:${layerId}`),
    }),
    setTapInterceptor: (intercept) => {
      interceptor = intercept;
      calls.push(intercept ? 'intercept:on' : 'intercept:off');
    },
  };
  const view: GardenViewport = {
    showGuests: () => undefined,
    addGuest: () => undefined,
    moveGuest: () => undefined,
    removeGuest: () => undefined,
    resetSelf: () => undefined,
    destroy: () => calls.push('destroy'),
    layers: surface,
  };
  const factory: GardenViewportFactory = async () => view;
  const tap = (tile: Tile): GardenTapResult | undefined => interceptor?.(tile);
  return { calls, factory, tap };
}

function setup(slots: SlotRegistry, viewport = layeredViewport()) {
  const sockets: FakeSocket[] = [];
  const onGardenState = vi.fn();
  const view = render(
    <GardenScreen
      boot={bootWith({ guest: MINJI })}
      self={MINJI}
      firstVisit={false}
      adjustedSlots={[]}
      slots={slots}
      onGardenState={onGardenState}
      viewportFactory={viewport.factory}
      connectionOptions={{
        url: 'ws://127.0.0.1/ws/garden',
        createSocket: () => {
          const s = new FakeSocket();
          sockets.push(s);
          return s;
        },
        setInterval: () => 1,
        clearInterval: () => undefined,
      }}
      reload={vi.fn()}
    />,
  );
  const socket = () => sockets[sockets.length - 1] as FakeSocket;
  return { viewport, socket, onGardenState, unmount: view.unmount };
}

function recordingSubscription(id: string, types: RealtimeSubscriptionRegistration['types']) {
  const seen: string[] = [];
  const registration: RealtimeSubscriptionRegistration = {
    id,
    types,
    onMessage: (m) => seen.push(m.type),
    onCatchUp: () => seen.push('catch-up'),
  };
  return { seen, registration };
}

async function connect(socket: () => FakeSocket, seq = 1) {
  await waitFor(() => expect(socket()).toBeDefined());
  act(() => {
    socket().open();
    socket().receive(ready(seq));
  });
}

describe('GardenScreen with C4 garden layers', () => {
  it('attaches each layer when the view is ready and detaches it when the garden goes away', async () => {
    const slots = createSlotRegistry();
    const detach = vi.fn();
    slots.registerGardenLayer({
      id: 'flowers',
      attach: (host) => {
        host.showSprite('flower:t16-12', { x: 16, y: 12 }, 'INT-001', 0);
        return () => ({ handled: false, walk: true });
      },
      detach,
    });
    const { viewport, unmount } = setup(slots);
    await waitFor(() => expect(viewport.calls).toContain('sprite:flowers:flower:t16-12'));
    expect(viewport.calls).toContain('intercept:on');

    unmount();
    expect(detach).toHaveBeenCalledTimes(1);
    expect(viewport.calls.slice(-3)).toEqual(['intercept:off', 'dispose:flowers', 'destroy']);
  });

  it('offers taps to layers in order: the first that handles it wins, a throwing layer is skipped', async () => {
    const slots = createSlotRegistry();
    slots.registerGardenLayer({
      id: 'broken',
      attach: () => () => {
        throw new Error('broken tap');
      },
    });
    slots.registerGardenLayer({
      id: 'flowers',
      attach: () => (tile) =>
        tile.x === 16 ? { handled: true, walk: false } : { handled: false, walk: true },
    });
    const { viewport } = setup(slots);
    await waitFor(() => expect(viewport.calls).toContain('intercept:on'));
    expect(viewport.tap({ x: 16, y: 12 })).toEqual({ handled: true, walk: false });
    expect(viewport.tap({ x: 3, y: 3 })).toEqual({ handled: false, walk: true });
  });

  it('skips a layer whose attach throws; the others and the garden keep going', async () => {
    const slots = createSlotRegistry();
    slots.registerGardenLayer({
      id: 'broken',
      attach: () => {
        throw new Error('broken attach');
      },
    });
    slots.registerGardenLayer({
      id: 'flowers',
      attach: (host) => {
        host.showMark('ring:mine', { x: 16, y: 12 }, 'ring');
        return () => ({ handled: false, walk: true });
      },
    });
    const { viewport } = setup(slots);
    await waitFor(() => expect(viewport.calls).toContain('mark:flowers:ring:mine'));
    expect(viewport.calls).toContain('dispose:broken');
    expect(screen.getByTestId('garden-screen')).toBeTruthy();
  });

  it('shows a layer overlay over the garden, and a throwing overlay only removes itself', async () => {
    const slots = createSlotRegistry();
    slots.registerGardenLayer({
      id: 'flowers',
      attach: () => () => ({ handled: false, walk: true }),
      overlay: () => <p data-testid="flower-banner">꽃 심을 자리를 골라 주세요</p>,
    });
    slots.registerGardenLayer({
      id: 'broken',
      attach: () => () => ({ handled: false, walk: true }),
      overlay: () => {
        throw new Error('broken overlay');
      },
    });
    setup(slots);
    expect(screen.getByTestId('flower-banner').textContent).toBe('꽃 심을 자리를 골라 주세요');
    expect(screen.getByTestId('garden-viewport')).toBeTruthy();
  });
});

describe('GardenScreen with C4 realtime subscriptions', () => {
  it('hands each subscription only the C3 types it asked for, next to U1 handling', async () => {
    const slots = createSlotRegistry();
    const flowers = recordingSubscription('flowers', ['flowerPlanted', 'gardenStateChanged']);
    const other = recordingSubscription('other', ['messageHidden']);
    slots.registerRealtimeSubscription(flowers.registration);
    slots.registerRealtimeSubscription(other.registration);
    const { socket, onGardenState } = setup(slots);
    await connect(socket);
    act(() => {
      socket().receive(flowerPlanted);
      socket().receive(messageHidden);
      socket().receive(stateChanged);
    });
    expect(flowers.seen).toEqual(['flowerPlanted', 'gardenStateChanged']);
    expect(other.seen).toEqual(['messageHidden']);
    expect(onGardenState).toHaveBeenCalled();
  });

  it('keeps delivering when one subscription throws', async () => {
    const slots = createSlotRegistry();
    slots.registerRealtimeSubscription({
      id: 'broken',
      types: ['flowerPlanted'],
      onMessage: () => {
        throw new Error('broken subscription');
      },
      onCatchUp: () => undefined,
    });
    const flowers = recordingSubscription('flowers', ['flowerPlanted']);
    slots.registerRealtimeSubscription(flowers.registration);
    const { socket } = setup(slots);
    await connect(socket);
    act(() => socket().receive(flowerPlanted));
    expect(flowers.seen).toEqual(['flowerPlanted']);
  });

  it('signals catch-up on every sessionReady after the first, not on the first', async () => {
    const slots = createSlotRegistry();
    const flowers = recordingSubscription('flowers', ['flowerPlanted']);
    slots.registerRealtimeSubscription(flowers.registration);
    const { socket } = setup(slots);
    await connect(socket);
    await waitFor(() => expect(slots.getSession().connected).toBe(true));
    expect(flowers.seen).toEqual([]);
    act(() => socket().receive(ready(9)));
    expect(flowers.seen).toEqual(['catch-up']);
  });

  it('signals catch-up when the app becomes visible again, not when it is hidden', async () => {
    const slots = createSlotRegistry();
    const flowers = recordingSubscription('flowers', ['flowerPlanted']);
    slots.registerRealtimeSubscription(flowers.registration);
    setup(slots);
    let visibility = 'hidden';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(
      () => visibility as DocumentVisibilityState,
    );
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(flowers.seen).toEqual([]);
    visibility = 'visible';
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(flowers.seen).toEqual(['catch-up']);
  });

  it('tells pieces who the guest is and whether the garden connection is up', async () => {
    const slots = createSlotRegistry();
    const sessions: unknown[] = [];
    slots.subscribeSession((s) => sessions.push(s));
    const { socket } = setup(slots);
    expect(slots.getSession()).toEqual({ guestId: MINJI.guestId, connected: false });
    await connect(socket);
    await waitFor(() => expect(slots.getSession().connected).toBe(true));
    act(() => socket().drop());
    expect(slots.getSession()).toEqual({ guestId: MINJI.guestId, connected: false });
    expect(sessions).toEqual([
      { guestId: MINJI.guestId, connected: false },
      { guestId: MINJI.guestId, connected: true },
      { guestId: MINJI.guestId, connected: false },
    ]);
  });
});
