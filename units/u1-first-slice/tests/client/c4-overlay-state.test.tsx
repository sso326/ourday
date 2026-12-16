/**
 * The guest garden hands the current garden state to every C4 layer overlay (C4 change
 * for U6, functional design "공유 계약과 다른 폴더에 필요한 변경" 3), and the overlay is drawn
 * again with the new value when gardenStateChanged arrives. An overlay that takes no
 * values (U4 flower layer) is drawn as before. The contract shape is checked in
 * tests/contracts/c4-overlay-state.test.ts.
 */
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GardenState } from '@contracts/garden-state';
import type { GardenOverlayProps } from '@contracts/guest-app-slots';
import { GuestApp } from '../../client/GuestApp';
import { GardenScreen } from '../../client/garden/GardenScreen';
import type { GardenViewport, GardenViewportFactory } from '../../client/garden/viewport';
import type { SocketLike } from '../../client/realtime/garden-connection';
import { createSlotRegistry, type SlotRegistry } from '../../client/shell/slots';
import { bootWith, GARDEN_STATE, MINJI } from './fixtures';

afterEach(cleanup);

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
}

const AT = '2027-02-27T05:00:00.000Z';
const ready = (gardenState: unknown) => ({
  type: 'sessionReady',
  seq: 1,
  sentAt: AT,
  payload: {
    self: { role: 'guest', guestId: MINJI.guestId },
    snapshot: { count: 0, guests: [] },
    gardenState,
  },
});
const changedTo = (mode: string, seq: number) => ({
  type: 'gardenStateChanged',
  seq,
  sentAt: AT,
  payload: { mode, photoUploadsOpen: false, modeChangedAt: AT, undoableUntil: null },
});

const view: GardenViewport = {
  showGuests: () => undefined,
  addGuest: () => undefined,
  moveGuest: () => undefined,
  removeGuest: () => undefined,
  resetSelf: () => undefined,
  destroy: () => undefined,
};
const factory: GardenViewportFactory = async () => view;

function ModeOverlay({ gardenState }: GardenOverlayProps) {
  return <p data-testid="overlay-mode">{gardenState.mode}</p>;
}

function registerLayers(slots: SlotRegistry) {
  slots.registerGardenLayer({
    id: 'festival',
    attach: () => () => ({ handled: false, walk: true }),
    overlay: ModeOverlay,
  });
  slots.registerGardenLayer({
    id: 'flowers',
    attach: () => () => ({ handled: false, walk: true }),
    overlay: function FlowerOverlayPiece() {
      return <p data-testid="flower-banner">꽃 심을 자리를 골라 주세요</p>;
    },
  });
}

function socketsFor() {
  const sockets: FakeSocket[] = [];
  return {
    sockets,
    socket: () => sockets[sockets.length - 1] as FakeSocket,
    options: {
      url: 'ws://127.0.0.1/ws/garden',
      createSocket: () => {
        const s = new FakeSocket();
        sockets.push(s);
        return s;
      },
      setInterval: () => 1,
      clearInterval: () => undefined,
    },
  };
}

describe('C4 layer overlays get the garden state', () => {
  it('hands the page garden state to the overlay and redraws it when the mode changes', async () => {
    const slots = createSlotRegistry();
    registerLayers(slots);
    const ws = socketsFor();
    render(
      <GuestApp
        boot={bootWith({ guest: MINJI })}
        slots={slots}
        viewportFactory={factory}
        connectionOptions={ws.options}
        reload={vi.fn()}
      />,
    );
    expect(screen.getByTestId('overlay-mode').textContent).toBe('normal');

    await waitFor(() => expect(ws.sockets.length).toBeGreaterThan(0));
    act(() => {
      ws.socket().open();
      ws.socket().receive(ready(GARDEN_STATE));
      ws.socket().receive(changedTo('festival', 2));
    });
    expect(screen.getByTestId('overlay-mode').textContent).toBe('festival');

    act(() => ws.socket().receive(changedTo('normal', 3)));
    expect(screen.getByTestId('overlay-mode').textContent).toBe('normal');
  });

  it('draws an overlay that takes no values exactly as before (U4 flower layer)', () => {
    const slots = createSlotRegistry();
    registerLayers(slots);
    const ws = socketsFor();
    render(
      <GuestApp
        boot={bootWith({ guest: MINJI })}
        slots={slots}
        viewportFactory={factory}
        connectionOptions={ws.options}
        reload={vi.fn()}
      />,
    );
    expect(screen.getByTestId('flower-banner').textContent).toBe('꽃 심을 자리를 골라 주세요');
  });

  it('waits to draw overlays until the garden state is known, then uses the one from sessionReady', async () => {
    const slots = createSlotRegistry();
    registerLayers(slots);
    const ws = socketsFor();
    // The same state holder GuestApp uses for the garden screen.
    const Harness = () => {
      const [state, setState] = useState<GardenState | null>(null);
      return (
        <GardenScreen
          boot={bootWith({ guest: MINJI, gardenState: null })}
          self={MINJI}
          firstVisit={false}
          adjustedSlots={[]}
          slots={slots}
          onGardenState={setState}
          gardenState={state}
          viewportFactory={factory}
          connectionOptions={ws.options}
          reload={vi.fn()}
        />
      );
    };
    render(<Harness />);
    expect(screen.queryByTestId('overlay-mode')).toBeNull();
    await waitFor(() => expect(ws.sockets.length).toBeGreaterThan(0));
    act(() => {
      ws.socket().open();
      ws.socket().receive(ready({ ...GARDEN_STATE, mode: 'festival' }));
    });
    expect(screen.getByTestId('overlay-mode').textContent).toBe('festival');
  });
});
