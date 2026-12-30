/**
 * The guest Festival layer's screen part (frontend-components FestivalLayer): the chip
 * "(*) Festival 진행 중", the welcome once, then the celebration frame above the action
 * dock, and falling petals. It draws nothing outside the Festival (BR2.3, BR2.4) and no
 * empty frame (BR1.8).
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { GardenOverlayProps } from '@contracts/guest-app-slots';
import type { AssetUrl } from './asset-url';
import { CelebrationFrame } from './CelebrationFrame';
import type { FestivalArtSlots } from './festival-art-slots';
import type { FestivalLayer } from './festival-layer';
import type { FrameStore } from './frame-store';
import { PetalsOverlay } from './PetalsOverlay';
import { WelcomeToast } from './WelcomeToast';

export interface FestivalOverlayDeps {
  readonly layer: FestivalLayer;
  readonly store: FrameStore;
  readonly art: FestivalArtSlots;
  readonly assetUrl: AssetUrl;
  readonly reducedMotion: () => boolean;
}

export function createFestivalOverlay(deps: FestivalOverlayDeps) {
  const { layer, store, art, assetUrl } = deps;
  const urlOf = (slot: { asset: string; file?: string } | null) =>
    slot === null ? undefined : assetUrl(slot.asset, slot.file);

  return function FestivalOverlay({ gardenState }: GardenOverlayProps) {
    useEffect(() => {
      layer.setGardenState(gardenState);
    }, [gardenState]);
    const [folded, setFolded] = useState(false);
    useEffect(() => {
      setFolded(false);
    }, [gardenState.modeChangedAt]);
    const view = useSyncExternalStore(layer.subscribe, layer.getView);
    const frame = useSyncExternalStore(store.subscribe, store.getState);
    if (!view.active) return null;
    const reduced = deps.reducedMotion();
    const petalsUrl = urlOf(art.fallingPetals);
    const photoFrames = art.photoFrames
      .map((f) => assetUrl(f.asset, f.file))
      .filter((u): u is string => u !== undefined);

    return (
      <div className="u6-overlay" data-testid="festival-overlay">
        {view.welcome && !reduced && <div className="u6-ceremony-light" aria-hidden="true" />}
        <p className="u6-chip" data-testid="festival-chip">
          ✿ 결혼식 축제
        </p>
        {!reduced && art.fallingPetals && petalsUrl && (
          <PetalsOverlay url={petalsUrl} sheet={art.fallingPetals} />
        )}
        {view.welcome && (
          <WelcomeToast
            background={urlOf(art.welcome)}
            weddingDate={gardenState.weddingInfo.weddingDate}
            onClose={layer.closeWelcome}
          />
        )}
        {!view.welcome && frame.status === 'playing' && folded && (
          <button className="u6-frame-reopen" type="button" onClick={() => setFolded(false)}>
            축하 액자 펼치기
          </button>
        )}
        {!view.welcome && frame.status === 'playing' && !folded && (
          <div className="u6-guest-frame-wrap">
            <button
              className="u6-frame-fold"
              type="button"
              onClick={() => setFolded(true)}
              aria-label="축하 액자 접기"
            >
              축하 액자 접기
            </button>
            <CelebrationFrame
              variant="guest"
              items={frame.items}
              index={frame.index}
              paused={frame.paused}
              motion={reduced ? 'none' : 'turn'}
              messageBackground={urlOf(art.messageMobile)}
              photoFrames={photoFrames}
              onPause={store.pause}
              onResume={store.resume}
              onNext={store.next}
              onPrevious={store.previous}
              onPhotoError={store.photoFailed}
            />
          </div>
        )}
      </div>
    );
  };
}
