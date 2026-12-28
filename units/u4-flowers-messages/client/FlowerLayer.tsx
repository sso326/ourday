/**
 * FlowerLayer (G4, G9) through the C4 garden layer: flower sprites (one INT-001
 * frame per spot kind, BR1.2), the dashed Paper ring and "내 꽃" plate on my flower,
 * and while choosing, a ring and a plus on empty spots within 3 tiles of the guest (up to 24).
 *
 * Taps: a flower opens its card (the avatar still walks next to it); an offered
 * spot opens the plant sheet (no walk); anything else goes on to U1's walking.
 *
 * The overlay shows the choosing banner, the short notices, and the off-screen
 * PlantedFlowerList for screen readers. Every message goes in as a text node (BR3.5).
 *
 * The host draws what U1's garden scene can draw; a grow animation for a new flower
 * needs a host feature C4 does not have (see the U4 code-generation diary).
 *
 * The venue variant (U6 follow-up, venue-pieces.ts) draws the flowers only and takes no taps.
 */
import { useEffect } from 'react';
import { celebrationPetalTiles } from './celebration-petals';
import type {
  GardenOverlayProps,
  GardenLayerHost,
  GardenLayerRegistration,
  GardenTapResult,
} from '@contracts/guest-app-slots';
import { FLOWER_STYLES } from '@contracts/flower-style';
import { flowerKindAt, FLOWER_FRAME } from '../domain/flower-spots';
import { COPY } from './copy';
import { useFlowerState, type FlowerStore } from './flower-store';

export const FLOWER_ASSET = 'INT-001';
export const FLOWER_SELECTION_ASSET = 'INT-007';
export const LAYER_ID = 'flowers';
/** G9 sheet: planting (params { spotId }) and message editing (params { edit: true }). */
export const PLANT_SHEET_ID = 'flower-plant';
export const CARD_SHEET_ID = 'flower-card';
export const BROWSE_SHEET_ID = 'flower-browse';

type Drawing =
  | { readonly kind: 'petal'; readonly x: number; readonly y: number; readonly frame: number }
  | { readonly kind: 'sprite'; readonly x: number; readonly y: number; readonly frame: number }
  | {
      readonly kind: 'mark';
      readonly x: number;
      readonly y: number;
      readonly mark: 'ring' | 'plus';
    }
  | { readonly kind: 'label'; readonly x: number; readonly y: number; readonly text: string };

const signature = (d: Drawing) => JSON.stringify(d);

/** Everything the layer should show for the state now, by host key. */
export function drawingsFor(store: FlowerStore, extended = false): Map<string, Drawing> {
  const state = store.getState();
  const out = new Map<string, Drawing>();
  for (const flower of state.flowers.values()) {
    const tile = { x: flower.tileX, y: flower.tileY };
    out.set(`flower:${flower.flowerId}`, {
      kind: 'sprite',
      ...tile,
      frame:
        flower.flowerStyle && (extended || FLOWER_STYLES.indexOf(flower.flowerStyle) < 3)
          ? FLOWER_STYLES.indexOf(flower.flowerStyle)
          : FLOWER_FRAME[flowerKindAt(tile)],
    });
  }
  const mine = store.myFlower();
  if (mine) {
    out.set('mine:ring', { kind: 'mark', x: mine.tileX, y: mine.tileY, mark: 'ring' });
    out.set('mine:label', { kind: 'label', x: mine.tileX, y: mine.tileY, text: COPY.myFlower });
  }
  if (state.phase.kind !== 'idle' && state.writable && !mine) {
    for (const spot of store.offeredSpots()) {
      out.set(`spot-ring:${spot.spotId}`, { kind: 'mark', ...spot.tile, mark: 'ring' });
      out.set(`spot-plus:${spot.spotId}`, { kind: 'mark', ...spot.tile, mark: 'plus' });
    }
  }
  return out;
}

export interface FlowerLayerController {
  readonly registration: GardenLayerRegistration;
  /** Moves the camera when the garden view is up; does nothing otherwise. */
  focus(tile: { x: number; y: number }): void;
  startChoosing(): void;
}

export interface FlowerLayerOptions {
  readonly extended?: boolean;
  readonly celebrationPetals?: boolean;
  /** The registered layer id; the venue screen uses its own. */
  readonly id?: string;
  /**
   * 'venue' (the U6 venue screen, U6 follow-up): flowers only, no taps (no card, no planting,
   * nobody walks), and an overlay with just the off-screen flower list.
   */
  readonly variant?: 'guest' | 'venue';
}

const NO_TAP: GardenTapResult = { handled: false, walk: false };

export function createFlowerLayer(
  store: FlowerStore,
  openSheet: (id: string, params?: Readonly<Record<string, unknown>>) => void,
  options: FlowerLayerOptions = {},
): FlowerLayerController {
  const venue = options.variant === 'venue';
  let host: GardenLayerHost | null = null;
  let unsubscribe: (() => void) | null = null;
  const drawn = new Map<string, string>();
  let normalMode = false;

  function redraw() {
    const target = host;
    if (!target) return;
    const wanted = drawingsFor(store, options.extended);
    if (!venue && options.celebrationPetals && normalMode) {
      for (const tile of celebrationPetalTiles(store.getState().flowers.size)) {
        wanted.set(`petal:${tile.x},${tile.y}`, { kind: 'petal', ...tile, frame: (tile.x * 7 + tile.y * 13) % 4 });
      }
    }
    for (const key of [...drawn.keys()]) {
      if (!wanted.has(key)) {
        target.remove(key);
        drawn.delete(key);
      }
    }
    for (const [key, drawing] of wanted) {
      const sig = signature(drawing);
      if (drawn.get(key) === sig) continue;
      const tile = { x: drawing.x, y: drawing.y };
      if (drawing.kind === 'sprite')
        target.showSprite(
          key,
          tile,
          options.extended ? FLOWER_SELECTION_ASSET : FLOWER_ASSET,
          drawing.frame,
        );
      else if (drawing.kind === 'petal') target.showSprite(key, tile, 'GAR-010', drawing.frame, 'plum-petals-path.png');
      else if (drawing.kind === 'mark') target.showMark(key, tile, drawing.mark);
      else target.showLabel(key, tile, drawing.text);
      drawn.set(key, sig);
    }
  }

  function onTap(tile: { x: number; y: number }): GardenTapResult {
    const flower = store.flowerAt(tile);
    if (flower) {
      store.cancelChoosing();
      openSheet(CARD_SHEET_ID, { flowerId: flower.flowerId });
      return { handled: true, walk: true };
    }
    const state = store.getState();
    if (state.phase.kind === 'choosing') {
      const origin = host?.stopAndGetGuestTile?.();
      if (origin) store.startChoosing(origin);
      else { store.cancelChoosing(); return { handled: false, walk: true }; }
      const spot = store.offeredSpots().find((s) => s.tile.x === tile.x && s.tile.y === tile.y);
      if (spot) {
        store.chooseSpot(spot.spotId);
        openSheet(PLANT_SHEET_ID, { spotId: spot.spotId });
        return { handled: true, walk: false };
      }
      // A tap elsewhere leaves selection mode and resumes walking.
      store.cancelChoosing();
    }
    return { handled: false, walk: true };
  }

  const registration: GardenLayerRegistration = {
    id: options.id ?? LAYER_ID,
    attach(next) {
      unsubscribe?.();
      host = next;
      drawn.clear();
      next.clear();
      unsubscribe = store.subscribe(redraw);
      redraw();
      // W1 1: the garden view is ready, so read the flowers (again after a rebuild).
      void store.load();
      return venue ? () => NO_TAP : onTap;
    },
    detach() {
      store.cancelChoosing();
      unsubscribe?.();
      unsubscribe = null;
      host = null;
      drawn.clear();
    },
    overlay: venue
      ? function VenueFlowerOverlayPiece() {
          return <PlantedFlowerList store={store} />;
        }
      : function FlowerOverlayPiece({ gardenState }: GardenOverlayProps) {
          useEffect(() => {
            normalMode = gardenState.mode === 'normal';
            redraw();
            return () => { normalMode = false; redraw(); };
          }, [gardenState.mode]);
          return (
            <FlowerOverlay
              store={store}
              onRecommended={() => {
                if (store.getState().phase.kind !== 'choosing') return;
                const origin = host?.stopAndGetGuestTile?.();
                if (!origin) { store.cancelChoosing(); store.showNotice(COPY.positionUnavailable); return; }
                store.startChoosing(origin);
                const spot = store.offeredSpots()[0];
                if (!spot) { store.cancelChoosing(); store.showNotice(COPY.noNearbySpots); return; }
                store.chooseSpot(spot.spotId);
                openSheet(PLANT_SHEET_ID, { spotId: spot.spotId });
              }}
              onBrowse={() => {
                store.cancelChoosing();
                openSheet(BROWSE_SHEET_ID);
              }}
            />
          );
        },
  };

  return {
    registration,
    focus: (tile) => host?.focusTile(tile),
    startChoosing() {
      const origin = host?.stopAndGetGuestTile?.();
      if (!origin) {
        store.showNotice(COPY.positionUnavailable);
        return;
      }
      store.startChoosing(origin);
      if (store.offeredSpots().length === 0) {
        store.cancelChoosing();
        store.showNotice(COPY.noNearbySpots);
        return;
      }
      host?.focusTile(origin);
    },
  };
}

export function FlowerOverlay({
  store,
  onBrowse,
  onRecommended,
}: {
  readonly store: FlowerStore;
  readonly onBrowse?: () => void;
  readonly onRecommended?: () => void;
}) {
  const state = useFlowerState(store);
  return (
    <div className="u4-overlay">
      {state.phase.kind === 'choosing' && (
        <div className="u4-choose-banner" role="status" data-testid="flower-choose-banner">
          <span>{store.offeredSpots().length ? COPY.chooseSpot : COPY.noNearbySpots}</span>
          {onRecommended && store.offeredSpots().length > 0 && (
            <button type="button" className="od-pill-button u4-recommended-spot" data-testid="flower-recommended-spot" onClick={onRecommended}>가장 가까운 자리에 심기</button>
          )}
          <button
            type="button"
            className="od-pill-button"
            data-testid="flower-choose-cancel"
            onClick={() => store.cancelChoosing()}
          >
            {COPY.cancel}
          </button>
        </div>
      )}
      {state.notice && (
        <div className="u4-notice" role="status" data-testid="flower-notice" key={state.notice.id}>
          {state.notice.text}
        </div>
      )}
      {onBrowse && state.phase.kind === 'idle' && (
        <button type="button" className="od-pill-button u4-browse-button" onClick={onBrowse}>
          꽃 구경
        </button>
      )}
      <PlantedFlowerList store={store} />
    </div>
  );
}

/** Off-screen list for screen readers (G4 전체 보기): "{이름}의 꽃, {메시지 또는 '메시지 없음'}". */
export function PlantedFlowerList({ store }: { readonly store: FlowerStore }) {
  const state = useFlowerState(store);
  const flowers = [...state.flowers.values()];
  return (
    <ul
      className="u4-visually-hidden"
      aria-label={COPY.plantedList}
      tabIndex={0}
      data-testid="planted-flower-list"
    >
      {flowers.map((flower) => (
        <li key={flower.flowerId} data-testid="planted-flower-item">
          {flower.flowerId === state.myFlowerId ? `${COPY.myFlower}, ` : ''}
          {COPY.flowerOf(flower.nickname)}, {flower.message ? flower.message.text : COPY.noMessage}
        </li>
      ))}
    </ul>
  );
}
