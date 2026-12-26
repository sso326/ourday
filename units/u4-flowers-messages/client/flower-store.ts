/**
 * The one flower state the U4 guest pieces share (frontend-components.md
 * "FlowerStore"). It changes only through the server read (BR5.1), the realtime
 * messages (W7) and the guest's own actions; a catch-up replaces the list whole.
 * No DOM here: React pieces read it with useFlowerState.
 */
import { useSyncExternalStore } from 'react';
import type { FlowerStyle } from '@contracts/flower-style';
import type { Result } from '@contracts/common';
import type { Tile } from '@contracts/garden-map';
import type { ServerMessage } from '@contracts/garden-realtime';
import type { VisibleFlower } from '@contracts/garden-records-read';
import { nearbyEmptySpots, type FlowerSpot } from '../domain/flower-spots';
import { COPY, errorText } from './copy';
import type { FlowersApi, PlantAnswer } from './flowers-api';

export type Phase =
  | { readonly kind: 'idle' }
  | { readonly kind: 'choosing' }
  | { readonly kind: 'sheet'; readonly spotId: string };

export interface Notice {
  readonly id: number;
  readonly text: string;
}

export interface FlowerState {
  /** By flowerId. A hidden message is null. */
  readonly flowers: ReadonlyMap<string, VisibleFlower>;
  readonly myFlowerId: string | null;
  readonly writable: boolean;
  readonly connected: boolean;
  readonly phase: Phase;
  readonly plantingOrigin: Tile | null;
  readonly loadState: 'loading' | 'ready' | 'failed';
  /** Short message over the garden ("꽃을 심었어요" and the like). */
  readonly notice: Notice | null;
  /** The message being written: kept when planting fails (G9). */
  readonly draft: string;
  /** Set when the server said FLOWERS_FULL before the list caught up. */
  readonly fullReported: boolean;
}

export const NOTICE_MS = 3_000;

export interface FlowerStore {
  getState(): FlowerState;
  subscribe(listener: () => void): () => void;
  readonly spots: readonly FlowerSpot[];
  spotById(spotId: string): FlowerSpot | undefined;
  /** Reads the list again and replaces it whole (start and catch-up). */
  load(): Promise<void>;
  apply(message: ServerMessage): void;
  setConnected(connected: boolean): void;
  startChoosing(origin: Tile): void;
  cancelChoosing(): void;
  chooseSpot(spotId: string): void;
  /** Back to choosing after the plant sheet was closed without planting. */
  sheetClosed(): void;
  setDraft(text: string): void;
  plant(spotId: string, message: string, flowerStyle?: FlowerStyle): Promise<Result<PlantAnswer>>;
  writeMessage(text: string): Promise<Result<{ messageId: string; text: string }>>;
  showNotice(text: string): void;
  // Derived values
  takenSpotIds(): ReadonlySet<string>;
  offeredSpots(): FlowerSpot[];
  isFull(): boolean;
  myFlower(): VisibleFlower | null;
  flowerAt(tile: Tile): VisibleFlower | null;
}

export interface FlowerStoreOptions {
  readonly api: FlowersApi;
  readonly spots: readonly FlowerSpot[];
  /** Timers, replaceable in tests. */
  readonly setTimer?: (fn: () => void, ms: number) => unknown;
}

const INITIAL: FlowerState = {
  flowers: new Map(),
  myFlowerId: null,
  writable: true,
  connected: false,
  phase: { kind: 'idle' },
  plantingOrigin: null,
  loadState: 'loading',
  notice: null,
  draft: '',
  fullReported: false,
};

export function createFlowerStore(options: FlowerStoreOptions): FlowerStore {
  const { api, spots } = options;
  const setTimer = options.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const spotIndex = new Map(spots.map((s) => [s.spotId, s]));
  let state: FlowerState = INITIAL;
  let noticeSeq = 0;
  let loadSeq = 0;
  const listeners = new Set<() => void>();

  const set = (next: Partial<FlowerState>) => {
    state = { ...state, ...next };
    for (const listener of [...listeners]) listener();
  };

  const withFlower = (flower: VisibleFlower) => {
    const flowers = new Map(state.flowers);
    flowers.set(flower.flowerId, flower);
    return flowers;
  };

  const updateMessage = (flowerId: string, message: VisibleFlower['message']) => {
    const flower = state.flowers.get(flowerId);
    if (!flower) return;
    set({ flowers: withFlower({ ...flower, message }) });
  };

  const store: FlowerStore = {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    spots,
    spotById: (spotId) => spotIndex.get(spotId),

    async load() {
      const seq = ++loadSeq;
      const result = await api.list();
      if (seq !== loadSeq) return; // a newer read is on its way
      if (!result.ok) {
        // W1 6: the garden shows without flowers; the next catch-up reads again.
        set({ loadState: state.loadState === 'ready' ? 'ready' : 'failed' });
        return;
      }
      const flowers = new Map(result.value.flowers.map((f) => [f.flowerId, f]));
      const taken = new Set(result.value.flowers.map((f) => f.spotId));
      const phase = state.phase;
      const lostSpot = phase.kind === 'sheet' && taken.has(phase.spotId);
      set({
        flowers,
        myFlowerId: result.value.myFlowerId,
        writable: result.value.writable,
        loadState: 'ready',
        fullReported: false,
        ...(lostSpot ? { phase: { kind: 'choosing' as const } } : {}),
        ...(!result.value.writable || result.value.myFlowerId
          ? { phase: { kind: 'idle' as const } }
          : {}),
      });
      if (lostSpot) store.showNotice(COPY.errors.SPOT_TAKEN);
    },

    apply(message) {
      switch (message.type) {
        case 'flowerPlanted': {
          const p = message.payload;
          const flower: VisibleFlower = {
            flowerId: p.flowerId,
            spotId: p.spotId,
            ...(p.flowerStyle ? { flowerStyle: p.flowerStyle } : {}),
            tileX: p.tileX,
            tileY: p.tileY,
            nickname: p.nickname,
            plantedAt: message.sentAt,
            message: p.message,
          };
          const known = state.flowers.get(p.flowerId);
          set({ flowers: withFlower(known ? { ...flower, plantedAt: known.plantedAt } : flower) });
          const phase = state.phase;
          if (
            phase.kind === 'sheet' &&
            phase.spotId === p.spotId &&
            state.myFlowerId !== p.flowerId
          ) {
            set({ phase: { kind: 'choosing' } });
            store.showNotice(COPY.errors.SPOT_TAKEN);
          }
          return;
        }
        case 'messageUpdated':
        case 'messageShown':
          updateMessage(message.payload.flowerId, {
            messageId: message.payload.messageId,
            text: message.payload.text,
          });
          return;
        case 'messageHidden':
          updateMessage(message.payload.flowerId, null);
          return;
        case 'gardenStateChanged': {
          const writable = message.payload.mode !== 'memory';
          set({ writable, ...(writable ? {} : { phase: { kind: 'idle' as const } }) });
          return;
        }
        default:
          return;
      }
    },

    setConnected: (connected) => {
      if (connected !== state.connected) set({ connected });
    },
    startChoosing: (plantingOrigin) => set({ phase: { kind: 'choosing' }, plantingOrigin }),
    cancelChoosing: () => set({ phase: { kind: 'idle' } }),
    chooseSpot: (spotId) => set({ phase: { kind: 'sheet', spotId } }),
    sheetClosed: () => {
      if (state.phase.kind === 'sheet') set({ phase: { kind: 'choosing' } });
    },
    setDraft: (draft) => set({ draft }),

    async plant(spotId, message, flowerStyle) {
      const result = await api.plant({
        spotId,
        ...(message.length > 0 ? { message } : {}),
        ...(flowerStyle ? { flowerStyle } : {}),
      });
      if (result.ok) {
        const { flower, alreadyPlanted } = result.value;
        set({
          flowers: withFlower(flower),
          myFlowerId: flower.flowerId,
          phase: { kind: 'idle' },
          draft: alreadyPlanted ? state.draft : '',
        });
        if (!alreadyPlanted) store.showNotice(COPY.planted);
        return result;
      }
      switch (result.error.code) {
        case 'SPOT_TAKEN':
          set({ phase: { kind: 'choosing' } });
          store.showNotice(errorText('SPOT_TAKEN'));
          void store.load();
          break;
        case 'FLOWERS_FULL':
          set({ phase: { kind: 'idle' }, fullReported: true });
          void store.load();
          break;
        case 'MODE_CLOSED':
          set({ phase: { kind: 'idle' }, writable: false });
          store.showNotice(errorText('MODE_CLOSED'));
          break;
        default:
          break;
      }
      return result;
    },

    async writeMessage(text) {
      const result = await api.writeMessage(text);
      const mine = state.myFlowerId;
      if (result.ok) {
        if (mine)
          updateMessage(mine, { messageId: result.value.messageId, text: result.value.text });
        set({ draft: '' });
        store.showNotice(COPY.saved);
      } else if (result.error.code === 'MODE_CLOSED') {
        set({ writable: false });
        store.showNotice(errorText('MODE_CLOSED'));
      } else if (result.error.code === 'MESSAGE_HIDDEN' && mine) {
        updateMessage(mine, null);
      }
      return result;
    },

    showNotice(text) {
      const id = ++noticeSeq;
      set({ notice: { id, text } });
      setTimer(() => {
        if (state.notice?.id === id) set({ notice: null });
      }, NOTICE_MS);
    },

    takenSpotIds: () => new Set([...state.flowers.values()].map((f) => f.spotId)),
    offeredSpots: () =>
      state.plantingOrigin
        ? nearbyEmptySpots(spots, store.takenSpotIds(), state.plantingOrigin)
        : [],
    isFull: () => state.fullReported || state.flowers.size >= spots.length,
    myFlower: () => (state.myFlowerId ? (state.flowers.get(state.myFlowerId) ?? null) : null),
    flowerAt(tile) {
      for (const flower of state.flowers.values()) {
        if (flower.tileX === tile.x && flower.tileY === tile.y) return flower;
      }
      return null;
    },
  };
  return store;
}

export function useFlowerState(store: FlowerStore): FlowerState {
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}
