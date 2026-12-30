/**
 * The Festival garden layer's state, outside React (rules.md BR2.1 to BR2.6;
 * frontend-components FestivalLayer):
 *
 * - It follows the garden mode the overlay is given (C4 GardenOverlayProps). Festival
 *   draws the art and starts the frame; any other mode clears both (GAR-008 shows again).
 * - The welcome shows once per Festival start on this screen (kept per tab), then the
 *   frame plays; the list is read already while the welcome shows.
 * - The bloom scene plays only on a screen that watched the start, with all stages
 *   approved and without reduced motion; otherwise the full bloom shows at once, and with
 *   no approved full bloom nothing is drawn (BR2.5, BR2.6).
 * - The couple stand on the grass left and right in front of the trunk when approved.
 * - GAR-010 petals lie on every path tile (C4 showSprite with `file`); ending clears them too.
 *
 * The guest app and the venue screen use the same layer; the venue has no welcome.
 */
import { TILE_SIZE } from '@contracts/garden-realtime';
import type { GardenState } from '@contracts/garden-state';
import type { GardenLayerHost, GardenTapHandler } from '@contracts/guest-app-slots';
import { WELCOME_MS } from '../domain/festival-limits';
import { bloomPlan, festivalVisible, welcomeDue } from '../domain/festival-scene';
import type { AssetUrl } from './asset-url';
import {
  BRIDE_TILE,
  GROOM_TILE,
  pathPetalFrame,
  pathPetalTiles,
  PLUM_TRUNK_TILE,
  type FestivalArtSlots,
  type SpriteArt,
} from './festival-art-slots';
import type { FrameStore } from './frame-store';
import type { FestivalTimers } from './timers';

/** Where this tab remembers the last welcomed Festival (sessionStorage in the browser). */
export interface WelcomeMemory {
  get(): string | null;
  set(value: string): void;
}

const WELCOME_KEY = 'ourday.festival.welcomed';

export const sessionWelcomeMemory: WelcomeMemory = {
  get() {
    try {
      return window.sessionStorage.getItem(WELCOME_KEY);
    } catch {
      return null;
    }
  },
  set(value) {
    try {
      window.sessionStorage.setItem(WELCOME_KEY, value);
    } catch {
      // Private mode without storage: the welcome may show again after a reload.
    }
  },
};

export interface FestivalLayerView {
  readonly active: boolean;
  readonly welcome: boolean;
}

export interface FestivalLayer {
  getView(): FestivalLayerView;
  subscribe(listener: () => void): () => void;
  setGardenState(state: GardenState, playMotion?: boolean): void;
  closeWelcome(): void;
  attach(host: GardenLayerHost): GardenTapHandler;
  detach(): void;
}

export interface FestivalLayerOptions {
  readonly art: FestivalArtSlots;
  readonly assetUrl: AssetUrl;
  /** The frame this layer starts and stops; null when something else drives it (venue). */
  readonly store: FrameStore | null;
  readonly timers: FestivalTimers;
  readonly reducedMotion: () => boolean;
  /** null: no welcome (the venue screen). */
  readonly welcomeMemory: WelcomeMemory | null;
  /** Retain a fully bloomed stage on the venue screen after the ceremony ends. */
  readonly retainFinalArt?: boolean;
}

const passTap: GardenTapHandler = () => ({ handled: false, walk: true });

export function createFestivalLayer(options: FestivalLayerOptions): FestivalLayer {
  const { art, store, timers } = options;
  const listeners = new Set<() => void>();
  let view: FestivalLayerView = { active: false, welcome: false };
  let host: GardenLayerHost | null = null;
  let lastMode: GardenState['mode'] | null = null;
  let finalArt = false;
  let explicitMotion = false;
  let cancelWelcome: (() => void) | null = null;
  let bloomTimers: Array<() => void> = [];

  const set = (next: Partial<FestivalLayerView>) => {
    view = { ...view, ...next };
    for (const listener of [...listeners]) listener();
  };
  let cancelDance: (() => void) | undefined;
  const stopBloom = () => {
    cancelDance?.();
    cancelDance = undefined;
    for (const cancel of bloomTimers) cancel();
    bloomTimers = [];
  };
  const approved = (sprite: SpriteArt | null) =>
    sprite !== null && options.assetUrl(sprite.asset) !== undefined;

  function drawSprite(key: string, tile: { x: number; y: number }, sprite: SpriteArt | null) {
    if (!host?.showLargeSprite || sprite === null) return;
    host.showLargeSprite(key, tile, sprite.asset, sprite.frame, sprite.size);
  }

  function drawArt(watchedStart: boolean) {
    if (host === null) return;
    stopBloom();
    const [bud, half, full] = art.bloomStages;
    const plan = bloomPlan({
      stagesApproved: [approved(bud), approved(half), approved(full)],
      reducedMotion: !explicitMotion && options.reducedMotion(),
      watchedStart,
    });
    if (plan.kind === 'scene' && !options.retainFinalArt) host.focusTile(PLUM_TRUNK_TILE);
    if (plan.kind === 'full') drawSprite('bloom', PLUM_TRUNK_TILE, full);
    if (plan.kind === 'scene') {
      drawSprite('bloom', PLUM_TRUNK_TILE, bud);
      bloomTimers = [
        timers.schedule(() => drawSprite('bloom', PLUM_TRUNK_TILE, half), plan.stepMs),
        timers.schedule(() => drawSprite('bloom', PLUM_TRUNK_TILE, full), plan.stepMs * 2),
      ];
    }
    const danceTile = { x: PLUM_TRUNK_TILE.x, y: BRIDE_TILE.y };
    const pose = (frame: number) =>
      host?.showLargeSprite?.('dance', danceTile, 'CHR-011', frame, { width: 96, height: 56 });
    function revealCouple() {
      if (
        approved(art.bride) &&
        approved(art.groom) &&
        options.assetUrl('CHR-011') &&
        pose(view.active ? 1 : 0)
      ) {
        if (view.active && (explicitMotion || !options.reducedMotion())) {
          const steps = [2, 3, 4, 1, 5, 6, 7, 1, 8, 1, 9, 1];
          let beat = 0;
          const step = () => {
            if (!host || !view.active) return;
            pose(steps[beat++ % steps.length]!);
            cancelDance = timers.schedule(step, 320);
          };
          cancelDance = timers.schedule(step, 320);
        }
      } else {
        drawSprite('bride', BRIDE_TILE, art.bride);
        drawSprite('groom', GROOM_TILE, art.groom);
      }
    }
    if (
      plan.kind === 'scene' &&
      options.assetUrl('CHR-011') &&
      approved(art.bride) &&
      approved(art.groom)
    ) {
      host.remove('dance');
      bloomTimers.push(timers.schedule(revealCouple, plan.stepMs * 2 + 350));
    } else revealCouple();
    drawPathPetals();
  }

  /** GAR-010 petals on every path tile, with the C4 `file` value (32 px frames only). */
  function drawPathPetals() {
    const petals = art.pathPetals;
    if (host === null || petals === null || petals.frameSize !== TILE_SIZE) return;
    if (options.assetUrl(petals.asset, petals.file) === undefined) return;
    for (const tile of pathPetalTiles()) {
      const frame = pathPetalFrame(tile, petals.frames);
      host.showSprite(`petals:${tile.x}-${tile.y}`, tile, petals.asset, frame, petals.file);
    }
  }

  function closeWelcome() {
    cancelWelcome?.();
    cancelWelcome = null;
    if (!view.welcome) return;
    set({ welcome: false });
    if (view.active) store?.start();
  }

  function enter(state: GardenState) {
    const watchedStart = lastMode === 'normal';
    const key = state.modeChangedAt ?? 'festival';
    const memory = options.welcomeMemory;
    const welcome = memory !== null && welcomeDue(key, memory.get());
    if (welcome) {
      memory?.set(key);
      cancelWelcome = timers.schedule(closeWelcome, WELCOME_MS);
    }
    set({ active: true, welcome });
    if (welcome) store?.prefetch();
    else store?.start();
    drawArt(watchedStart);
  }

  function leave() {
    cancelWelcome?.();
    cancelWelcome = null;
    stopBloom();
    store?.stop();
    host?.clear();
    set({ active: false, welcome: false });
  }

  return {
    getView: () => view,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setGardenState(state, playMotion = false) {
      explicitMotion = playMotion;
      const festival = festivalVisible(state.mode);
      const keep = Boolean(
        options.retainFinalArt && !festival && (state.festivalEndedAt || state.mode === 'memory'),
      );
      if (festival && !view.active) {
        finalArt = false;
        enter(state);
      } else if (!festival && view.active) leave();
      if (keep && !finalArt) drawArt(false);
      else if (!keep && finalArt) host?.clear();
      finalArt = keep;
      lastMode = state.mode;
    },
    closeWelcome,
    attach(next) {
      host = next;
      // A rebuilt garden view gets the full bloom at once, never the scene again.
      if (view.active || finalArt) drawArt(false);
      return passTap;
    },
    detach() {
      stopBloom();
      host = null;
    },
  };
}
