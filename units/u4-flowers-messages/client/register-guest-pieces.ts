/**
 * The one function apps/web calls to put U4 into the guest app (C4 slots only;
 * functional-spec W8 4). It registers:
 * - the dock button `flowers` (BR7.1): "꽃 심기" / "내 꽃 보기" / "정원이 꽃으로 가득
 *   찼어요", not pressable before the flower list arrived (BR1.6) or while
 *   disconnected; in Memory Garden only "내 꽃 보기", for a guest with a flower, shown
 *   once the flower list arrives (U7 BR2.2);
 * - two sheets: `flower-plant` (G9, planting with { spotId } and editing with
 *   { edit: true }) and `flower-card` (G10, { flowerId });
 * - the garden layer `flowers` (flowers, my ring, up to 24 nearby offered spots);
 * - the realtime subscription `flowers` (W7) with the catch-up re-read (BR5.1).
 *
 * Nothing is registered when INT-001 is not approved: no button and no flower
 * pictures (BR7.1). A duplicate id stops at the first refusal and nothing else is
 * registered, so the first set stays whole.
 */
import { createElement } from 'react';
import { err, ok, type Result } from '@contracts/common';
import type { GuestAppSlots, SheetProps } from '@contracts/guest-app-slots';
import { flowerButtonState } from '../domain/flower-button';
import { computeFlowerSpots, FLOWER_FRAME } from '../domain/flower-spots';
import { COPY } from './copy';
import { FlowerBrowseSheet, type BrowseContext } from './FlowerBrowseSheet';
import { FlowerCard } from './FlowerCard';
import {
  BROWSE_SHEET_ID,
  CARD_SHEET_ID,
  createFlowerLayer,
  FLOWER_ASSET,
  FLOWER_SELECTION_ASSET,
  PLANT_SHEET_ID,
} from './FlowerLayer';
import { createFlowerStore, type FlowerStore } from './flower-store';
import { createFlowersApi, type FlowersApi } from './flowers-api';
import { PlantFlowerSheet } from './PlantFlowerSheet';
import './flowers.css';

export const DOCK_BUTTON_ID = 'flowers';
export const BROWSE_DOCK_BUTTON_ID = 'flower-browse';
export const SUBSCRIPTION_ID = 'flowers';
/** Leaves room for other Units' dock buttons (U5 photos) on either side. */
export const DOCK_BUTTON_ORDER = 40;
/** INT-002 points down from the card (the card sits in the bottom sheet). */
export const CARD_TAIL_FILE = 'tail-down.svg';

export interface RegisterU4GuestPiecesOptions {
  /** The guest API; tests pass a fake. */
  readonly api?: FlowersApi;
  /** Timers for short notices; tests may replace them. */
  readonly setTimer?: (fn: () => void, ms: number) => unknown;
}

export interface U4GuestPieces {
  readonly store: FlowerStore;
}

export function registerU4GuestPieces(
  slots: GuestAppSlots,
  options: RegisterU4GuestPiecesOptions = {},
): Result<U4GuestPieces | null> {
  const flowerUrl = slots.assetUrl(FLOWER_ASSET);
  if (flowerUrl === undefined) return ok(null); // BR7.1: no button, no pictures
  const selectionUrl = slots.assetUrl(FLOWER_SELECTION_ASSET);
  const spots = computeFlowerSpots();
  if (!spots.ok) return err(spots.error.code, spots.error.message);

  const store = createFlowerStore({
    api: options.api ?? createFlowersApi(),
    spots: spots.value,
    ...(options.setTimer ? { setTimer: options.setTimer } : {}),
  });
  const openSheet = (id: string, params?: Readonly<Record<string, unknown>>) => {
    slots.openSheet(id, params);
  };
  const layer = createFlowerLayer(store, openSheet, {
    extended: Boolean(selectionUrl),
    celebrationPetals: Boolean(slots.assetUrl('GAR-010', 'plum-petals-path.png')),
  });

  function showMyFlower() {
    const mine = store.myFlower();
    if (!mine) return;
    layer.focus({ x: mine.tileX, y: mine.tileY });
    openSheet(CARD_SHEET_ID, { flowerId: mine.flowerId });
  }

  function pressDockButton() {
    const state = store.getState();
    if (state.myFlowerId !== null) {
      showMyFlower();
      return;
    }
    if (state.loadState !== 'ready' || store.isFull() || !state.connected || !state.writable)
      return;
    layer.startChoosing();
  }

  function PlantSheetPiece(props: SheetProps) {
    const edit = props.params?.edit === true;
    const spotId = typeof props.params?.spotId === 'string' ? props.params.spotId : '';
    return createElement(PlantFlowerSheet, {
      ...props,
      key: edit ? 'edit' : `plant:${spotId}`,
      store,
      mode: edit ? 'edit' : 'plant',
      flowerUrl: selectionUrl ?? flowerUrl,
      extended: Boolean(selectionUrl),
      showMyFlower: () => {
        const resume = browseContext(props.params);
        const mine = store.myFlower();
        if (resume && mine) openSheet(CARD_SHEET_ID, { flowerId: mine.flowerId, browseContext: resume });
        else showMyFlower();
      },
    });
  }

  function browseContext(params: SheetProps['params']): BrowseContext | undefined {
    const value = params?.browseContext;
    if (!value || typeof value !== 'object') return undefined;
    const c = value as Partial<BrowseContext>;
    return typeof c.query === 'string' && typeof c.onlyMessages === 'boolean' && typeof c.scrollTop === 'number' && typeof c.flowerId === 'string'
      ? { query: c.query, onlyMessages: c.onlyMessages, scrollTop: c.scrollTop, flowerId: c.flowerId } : undefined;
  }

  function CardSheetPiece(props: SheetProps) {
    const resume = browseContext(props.params);
    return createElement(FlowerCard, {
      ...props,
      store,
      tailUrl: slots.assetUrl('INT-002', CARD_TAIL_FILE),
      ...(resume ? { close: () => openSheet(BROWSE_SHEET_ID, { browseContext: resume }), returnLabel: '목록으로 돌아가기' } : {}),
      openEdit: () => openSheet(PLANT_SHEET_ID, { edit: true, ...(resume ? { browseContext: resume } : {}) }),
    });
  }

  const steps: Array<() => Result<void>> = [
    () =>
      slots.registerActionDockButton({
        id: DOCK_BUTTON_ID,
        order: DOCK_BUTTON_ORDER,
        label: COPY.dockPlant,
        icon: FLOWER_ASSET,
        iconFrame: { index: FLOWER_FRAME.tulip, size: 32 },
        opensSheet: PLANT_SHEET_ID,
        rooms: ['garden'],
        onPress: pressDockButton,
        // The button update sent when the list arrives draws the dock again, so this is read
        // again then (keepDockButtonInStep).
        visibleWhen: (gardenState) =>
          gardenState.mode !== 'memory' || store.getState().myFlowerId !== null,
      }),
    () =>
      slots.registerActionDockButton({
        id: BROWSE_DOCK_BUTTON_ID,
        order: DOCK_BUTTON_ORDER + 1,
        label: '꽃 구경',
        ...(slots.assetUrl('UI-003', 'icon-flower-browse.png')
          ? { icon: 'UI-003', iconFile: 'icon-flower-browse.png' }
          : { icon: FLOWER_ASSET, iconFrame: { index: FLOWER_FRAME.daisy, size: 32 } }),
        opensSheet: BROWSE_SHEET_ID,
        rooms: ['garden'],
        // The promenade mailbox opens the same list while travel is available.
        visibleWhen: state => state.mode === 'memory',
        onPress: () => {
          store.cancelChoosing();
          openSheet(BROWSE_SHEET_ID);
        },
      }),
    () =>
      slots.registerSheet({
        id: PLANT_SHEET_ID,
        title: COPY.sheetPlantTitle,
        component: PlantSheetPiece,
        closeTo: params => {
          const resume = browseContext(params);
          return resume ? { id: BROWSE_SHEET_ID, params: { browseContext: resume } } : null;
        },
      }),
    () =>
      slots.registerSheet({
        id: CARD_SHEET_ID,
        title: COPY.sheetCardTitle,
        component: CardSheetPiece,
        closeTo: params => {
          const resume = browseContext(params);
          return resume ? { id: BROWSE_SHEET_ID, params: { browseContext: resume } } : null;
        },
      }),
    () =>
      slots.registerSheet({
        id: BROWSE_SHEET_ID,
        title: '꽃과 축하 메시지',
        component: (props: SheetProps) =>
          createElement(FlowerBrowseSheet, {
            store,
            messagesOnly: props.params?.messagesOnly === true,
            resume: browseContext(props.params),
            onOpen: (flower, context) => {
              layer.focus({ x: flower.tileX, y: flower.tileY });
              openSheet(CARD_SHEET_ID, { flowerId: flower.flowerId, browseContext: context });
            },
          }),
      }),
    () => slots.registerGardenLayer(layer.registration),
    () =>
      slots.registerRealtimeSubscription({
        id: SUBSCRIPTION_ID,
        types: [
          'flowerPlanted',
          'messageUpdated',
          'messageHidden',
          'messageShown',
          'gardenStateChanged',
        ],
        onMessage: (message) => store.apply(message),
        onCatchUp: () => void store.load(),
      }),
  ];
  for (const step of steps) {
    const registered = step();
    if (!registered.ok) return { ok: false, error: registered.error };
  }

  keepDockButtonInStep(slots, store);
  store.setConnected(slots.getSession().connected);
  slots.subscribeSession((session) => store.setConnected(session.connected));
  return ok({ store });
}

/** Renames, disables or annotates the dock button whenever the flower state changes (BR7.1). */
function keepDockButtonInStep(slots: GuestAppSlots, store: FlowerStore): void {
  let last = '';
  const update = () => {
    const state = store.getState();
    const button = flowerButtonState({
      flowerApproved: true,
      mode: state.writable ? 'normal' : 'memory',
      hasFlower: state.myFlowerId !== null,
      full: store.isFull(),
      connected: state.connected,
      loadState: state.loadState,
    });
    // 'none' is Memory Garden without my flower: visibleWhen already hides the button.
    if (button.kind === 'none') return;
    const change = { label: button.label, disabled: button.disabled, note: button.note };
    const key = JSON.stringify(change);
    if (key === last) return;
    last = key;
    slots.updateActionDockButton(DOCK_BUTTON_ID, change);
  };
  store.subscribe(update);
  update();
}
