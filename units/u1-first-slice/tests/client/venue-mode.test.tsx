/**
 * The venue screen garden (U6 functional design "공유 계약과 다른 폴더에 필요한 변경" 1, 2;
 * U6 BR3.2, BR3.3): U1's garden screen in its venue variant, started with
 * mountVenueGarden. It opens /admin/ws/garden, draws every guest (there is no own
 * avatar), and runs C4 garden layers and realtime subscriptions registered in the same
 * shape as in the guest app. The camera and tap rules are in tests/garden/venue-mode.test.ts.
 */
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  GardenLayerRegistration,
  GardenOverlayProps,
  RealtimeSubscriptionRegistration,
} from '@contracts/guest-app-slots';
import { mountVenueGarden } from '../../client/index';
import { VenueGarden } from '../../client/garden/VenueGarden';
import type {
  GardenLayerSurface,
  GardenViewport,
  GardenViewportFactory,
  GardenViewportOptions,
} from '../../client/garden/viewport';
import type { SocketLike } from '../../client/realtime/garden-connection';
import { createSlotRegistry } from '../../client/shell/slots';
import { GARDEN_STATE, MINJI } from './fixtures';

afterEach(cleanup);

class FakeSocket implements SocketLike {
  readyState = 0;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  readonly sent: string[] = [];
  constructor(readonly url: string) {}
  send(data: string) {
    this.sent.push(data);
  }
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

const AT = '2027-02-27T05:00:00.000Z';
const guest = (guestId: string, nickname: string, x: number) => ({
  guestId,
  nickname,
  avatar: MINJI.avatar,
  position: { x, y: 528 },
});
const venueReady = (seq: number, guests: unknown[], gardenState: unknown = GARDEN_STATE) => ({
  type: 'sessionReady',
  seq,
  sentAt: AT,
  payload: {
    self: { role: 'venue', guestId: null },
    snapshot: { count: guests.length, guests },
    gardenState,
  },
});
const festivalStarted = {
  type: 'gardenStateChanged',
  seq: 5,
  sentAt: AT,
  payload: { mode: 'festival', photoUploadsOpen: false, modeChangedAt: AT, undoableUntil: AT },
};
const messageHidden = {
  type: 'messageHidden',
  seq: 6,
  sentAt: AT,
  payload: { messageId: 'message-1', flowerId: 'flower-1' },
};
const closedNotAuthorized = {
  type: 'sessionClosed',
  seq: 0,
  sentAt: AT,
  payload: { reason: 'NOT_AUTHORIZED' },
};

const ASSETS = [
  { id: 'GAR-001', path: 'assets/pixel/garden/tiles/grass.png' },
  { id: 'CHR-001', path: 'assets/pixel/characters/base/' },
];

function recordingViewport() {
  const calls: string[] = [];
  const options: GardenViewportOptions[] = [];
  const surface: GardenLayerSurface = {
    createHost: (layerId) => ({
      showSprite: () => true,
      showLargeSprite: (key) => {
        calls.push(`large:${layerId}:${key}`);
        return true;
      },
      showMark: () => undefined,
      showLabel: () => undefined,
      remove: () => undefined,
      clear: () => undefined,
      focusTile: () => undefined,
      dispose: () => calls.push(`dispose:${layerId}`),
    }),
    setTapInterceptor: () => undefined,
  };
  const view: GardenViewport = {
    showGuests: (guests) => calls.push(`show:${guests.map((g) => g.nickname).join(',')}`),
    addGuest: (g) => calls.push(`add:${g.nickname}`),
    moveGuest: (id, p) => calls.push(`move:${id}:${p.x}`),
    removeGuest: (id) => calls.push(`remove:${id}`),
    resetSelf: () => calls.push('reset'),
    destroy: () => calls.push('destroy'),
    layers: surface,
  };
  const factory: GardenViewportFactory = async (_element, o) => {
    options.push(o);
    return view;
  };
  return { calls, options, factory };
}

function fakeSockets() {
  const sockets: FakeSocket[] = [];
  return {
    sockets,
    socket: () => sockets[sockets.length - 1] as FakeSocket,
    // No url: the screen picks the address itself from the page location.
    options: {
      createSocket: (url: string) => {
        const s = new FakeSocket(url);
        sockets.push(s);
        return s;
      },
      setInterval: () => 1,
      clearInterval: () => undefined,
    },
  };
}

function recordingSubscription(): {
  seen: string[];
  registration: RealtimeSubscriptionRegistration;
} {
  const seen: string[] = [];
  return {
    seen,
    registration: {
      id: 'festival-realtime',
      types: ['gardenStateChanged', 'messageHidden'],
      onMessage: (m) => seen.push(m.type),
      onCatchUp: () => seen.push('catch-up'),
    },
  };
}

function ModeOverlay({ gardenState }: GardenOverlayProps) {
  return <p data-testid="venue-overlay-mode">{gardenState.mode}</p>;
}

const FESTIVAL_LAYER: GardenLayerRegistration = {
  id: 'festival',
  attach: (host) => {
    host.showLargeSprite?.('bloom', { x: 17, y: 9 }, 'GAR-009', 2, { width: 96, height: 96 });
    return () => ({ handled: false, walk: true });
  },
  overlay: ModeOverlay,
};

function renderVenue(options: { reload?: () => void } = {}) {
  const slots = createSlotRegistry({ assets: ASSETS });
  const subscription = recordingSubscription();
  slots.registerGardenLayer(FESTIVAL_LAYER);
  slots.registerRealtimeSubscription(subscription.registration);
  const viewport = recordingViewport();
  const ws = fakeSockets();
  const scheduled: (() => void)[] = [];
  const reload = options.reload ?? vi.fn();
  render(
    <VenueGarden
      slots={slots}
      assets={ASSETS}
      viewportFactory={viewport.factory}
      connectionOptions={ws.options}
      reload={reload}
      schedule={(fn) => {
        scheduled.push(fn);
        return () => undefined;
      }}
    />,
  );
  return { slots, subscription, viewport, ws, scheduled, reload };
}

async function connect(ws: ReturnType<typeof fakeSockets>, ready: unknown) {
  await waitFor(() => expect(ws.sockets.length).toBeGreaterThan(0));
  act(() => {
    ws.socket().open();
    ws.socket().receive(ready);
  });
}

describe('venue garden screen', () => {
  it('asks the view for the venue variant with no own avatar, using the approved assets', async () => {
    const { viewport } = renderVenue();
    await waitFor(() => expect(viewport.options).toHaveLength(1));
    const [options] = viewport.options;
    expect(options?.variant).toBe('venue');
    expect(options?.self).toBeNull();
    expect(options?.approvedAssetIds).toEqual(['GAR-001', 'CHR-001']);
    expect(options?.assets).toEqual(ASSETS);
  });

  it('connects to /admin/ws/garden on the same host, and never sends a move', async () => {
    const { ws } = renderVenue();
    await waitFor(() => expect(ws.sockets.length).toBe(1));
    expect(ws.socket().url).toBe(`ws://${window.location.host}/admin/ws/garden`);
    await connect(ws, venueReady(1, []));
    expect(ws.socket().sent.filter((s) => s.includes('presenceMove'))).toEqual([]);
  });

  it('draws every guest in the snapshot, then joins, moves and leaves', async () => {
    const { viewport, ws } = renderVenue();
    await waitFor(() => expect(viewport.options).toHaveLength(1));
    await connect(
      ws,
      venueReady(1, [guest('guest-minji', '민지', 560), guest('guest-junho', '준호', 600)]),
    );
    await waitFor(() => expect(viewport.calls).toContain('show:민지,준호'));
    act(() => {
      ws.socket().receive({
        type: 'presenceJoined',
        seq: 2,
        sentAt: AT,
        payload: guest('guest-sora', '소라', 500),
      });
      ws.socket().receive({
        type: 'presenceMoved',
        seq: 3,
        sentAt: AT,
        payload: { guestId: 'guest-minji', position: { x: 570, y: 528 } },
      });
      ws.socket().receive({
        type: 'presenceLeft',
        seq: 4,
        sentAt: AT,
        payload: { guestId: 'guest-junho' },
      });
    });
    expect(viewport.calls).toEqual(
      expect.arrayContaining(['add:소라', 'move:guest-minji:570', 'remove:guest-junho']),
    );
  });

  it('runs C4 garden layers and realtime subscriptions registered like in the guest app', async () => {
    const { viewport, ws, subscription } = renderVenue();
    await waitFor(() => expect(viewport.calls).toContain('large:festival:bloom'));
    await connect(ws, venueReady(1, []));
    act(() => {
      ws.socket().receive(festivalStarted);
      ws.socket().receive(messageHidden);
    });
    expect(subscription.seen).toEqual(['gardenStateChanged', 'messageHidden']);
  });

  it('hands overlays the garden state from sessionReady and keeps it current', async () => {
    const { ws } = renderVenue();
    expect(screen.queryByTestId('venue-overlay-mode')).toBeNull();
    await connect(ws, venueReady(1, []));
    expect(screen.getByTestId('venue-overlay-mode').textContent).toBe('normal');
    act(() => ws.socket().receive(festivalStarted));
    expect(screen.getByTestId('venue-overlay-mode').textContent).toBe('festival');
  });

  it('shows no tap hint and no guest notices', async () => {
    const { ws } = renderVenue();
    await connect(ws, venueReady(1, []));
    expect(screen.queryByTestId('tap-hint')).toBeNull();
    expect(screen.queryByTestId('look-adjusted')).toBeNull();
  });

  it('keeps the garden after a drop and connects again after a pause, then pieces catch up', async () => {
    const { viewport, ws, scheduled, subscription } = renderVenue();
    await connect(ws, venueReady(1, [guest('guest-minji', '민지', 560)]));
    act(() => ws.socket().drop());
    expect(viewport.calls).not.toContain('destroy');
    expect(ws.sockets).toHaveLength(1);
    expect(scheduled).toHaveLength(1);

    act(() => scheduled[0]?.());
    expect(ws.sockets).toHaveLength(2);
    act(() => {
      ws.socket().open();
      ws.socket().receive(venueReady(7, [guest('guest-minji', '민지', 560)]));
    });
    expect(subscription.seen).toContain('catch-up');
    expect(viewport.calls.filter((c) => c === 'destroy')).toEqual([]);
  });

  it('opens the venue page again when the server refuses the connection (login has run out)', async () => {
    const reload = vi.fn();
    const { ws } = renderVenue({ reload });
    await waitFor(() => expect(ws.sockets.length).toBe(1));
    act(() => {
      ws.socket().open();
      ws.socket().receive(closedNotAuthorized);
      ws.socket().drop();
    });
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('mountVenueGarden', () => {
  it('registers the layers and subscriptions it is given and unmounts cleanly', async () => {
    const container = document.createElement('div');
    document.body.append(container);
    const viewport = recordingViewport();
    const ws = fakeSockets();
    const subscription = recordingSubscription();
    let unmount: () => void = () => undefined;
    act(() => {
      unmount = mountVenueGarden(container, {
        layers: [FESTIVAL_LAYER],
        subscriptions: [subscription.registration],
        assets: ASSETS,
        seams: { viewportFactory: viewport.factory, connectionOptions: ws.options },
      });
    });
    await waitFor(() => expect(viewport.calls).toContain('large:festival:bloom'));
    await connect(ws, venueReady(1, []));
    act(() => ws.socket().receive(messageHidden));
    expect(subscription.seen).toEqual(['messageHidden']);
    act(() => unmount());
    expect(viewport.calls).toContain('dispose:festival');
    container.remove();
  });

  it('refuses two pieces with the same id (a composition mistake)', () => {
    const container = document.createElement('div');
    expect(() =>
      mountVenueGarden(container, {
        layers: [FESTIVAL_LAYER, FESTIVAL_LAYER],
        subscriptions: [],
        assets: ASSETS,
      }),
    ).toThrow(/festival/);
  });
});
