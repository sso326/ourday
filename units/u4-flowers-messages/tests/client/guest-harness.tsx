/**
 * A small stand-in for U1's guest app shell in screen tests: it registers the U4
 * pieces on fake C4 slots, attaches the garden layer to a fake host, and renders
 * the layer overlay, the dock button (with its C4 updates) and the open sheet.
 * Realtime messages and catch-up signals go straight into the registered subscription.
 */
import { act, render } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import type { GardenState } from '@contracts/garden-state';
import type { ServerMessage } from '@contracts/garden-realtime';
import { registerU4GuestPieces } from '../../client/register-guest-pieces';
import type { FlowerStore } from '../../client/flower-store';
import { createFakeFlowersApi, type FakeFlowersApi } from './fake-api';
import { createFakeSlots, type FakeLayerHost, type FakeSlots } from './fake-slots';

export const GARDEN_STATE: GardenState = {
  mode: 'normal',
  photoUploadsOpen: false,
  modeChangedAt: null,
  undoableUntil: null,
  festivalEndedAt: null,
  weddingInfo: {
    weddingDate: '2027-02-27',
    venueName: '예식장',
    invitationUrl: 'https://example.invalid/invitation',
    retentionUntil: '2028-02-27',
    deletionContact: '신랑 신부에게 알려 주세요',
  },
};

function TestShell({ slots, gardenState }: { slots: FakeSlots; gardenState: GardenState }) {
  useSyncExternalStore(slots.onChange, () => slots.version);
  const button = slots.dockButtons[0];
  const update = button ? slots.dockUpdate(button.id) : {};
  const open = slots.openedSheet;
  const sheet = open ? slots.sheets.find((s) => s.id === open.id) : undefined;
  const Overlay = slots.layers[0]?.overlay;
  const Body = sheet?.component;
  return (
    <div>
      {Overlay && <Overlay gardenState={gardenState} />}
      {button && button.visibleWhen(gardenState) && (
        <button
          type="button"
          data-testid="dock-button"
          aria-disabled={update.disabled || undefined}
          onClick={() => {
            if (!update.disabled) button.onPress?.();
          }}
        >
          {update.label ?? button.label}
        </button>
      )}
      {update.note && <span data-testid="dock-note">{update.note}</span>}
      {open && Body && (
        <section data-testid="open-sheet" data-sheet-id={open.id} aria-label={sheet?.title}>
          <Body
            gardenState={gardenState}
            close={() => slots.closeSheet()}
            {...(open.params !== undefined ? { params: open.params } : {})}
          />
        </section>
      )}
    </div>
  );
}

export interface GuestHarness {
  readonly slots: FakeSlots;
  readonly api: FakeFlowersApi;
  readonly host: FakeLayerHost;
  readonly store: FlowerStore;
  tap(x: number, y: number): ReturnType<ReturnType<FakeSlots['attachLayer']>['onTap']>;
  push(message: ServerMessage): void;
  catchUp(): Promise<void>;
  rerender(gardenState: GardenState): void;
}

export interface HarnessOptions {
  readonly api?: FakeFlowersApi;
  readonly approved?: Readonly<Record<string, string>>;
  readonly connected?: boolean;
  readonly gardenState?: GardenState;
}

/** Registers, attaches (which reads the flowers) and renders; waits for the first read. */
export async function renderGuestPieces(options: HarnessOptions = {}): Promise<GuestHarness> {
  const api = options.api ?? createFakeFlowersApi();
  const slots = createFakeSlots({
    ...(options.approved ? { approved: options.approved } : {}),
    session: { guestId: 'guest-me', connected: options.connected ?? true },
  });
  const registered = registerU4GuestPieces(slots, { api: api.api });
  if (!registered.ok || registered.value === null) throw new Error('U4 pieces did not register');
  const store = registered.value.store;
  let gardenState = options.gardenState ?? GARDEN_STATE;
  let attached!: ReturnType<FakeSlots['attachLayer']>;
  await act(async () => {
    attached = slots.attachLayer();
  });
  const view = render(<TestShell slots={slots} gardenState={gardenState} />);
  const subscription = slots.subscriptions[0];
  if (!subscription) throw new Error('no realtime subscription');
  return {
    slots,
    api,
    host: attached.host,
    store,
    tap(x, y) {
      let result!: ReturnType<typeof attached.onTap>;
      act(() => {
        result = attached.onTap({ x, y });
      });
      return result;
    },
    push(message) {
      act(() => subscription.onMessage(message));
    },
    async catchUp() {
      await act(async () => {
        subscription.onCatchUp();
      });
    },
    rerender(next) {
      gardenState = next;
      view.rerender(<TestShell slots={slots} gardenState={gardenState} />);
    },
  };
}

let seq = 100;
export function serverMessage<T extends ServerMessage['type']>(
  type: T,
  payload: Extract<ServerMessage, { type: T }>['payload'],
): ServerMessage {
  seq += 1;
  return { type, seq, sentAt: '2027-01-06T03:00:00.000Z', payload } as ServerMessage;
}
