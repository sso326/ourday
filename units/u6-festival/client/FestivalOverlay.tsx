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
import { Hearts } from './CelebrationEffects';
import { BUBBLE_COOLDOWN_MS } from '@contracts/garden-realtime';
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

  return function FestivalOverlay({
    gardenState,
    sendHeart,
    finale,
    heartPulse,
    portrait,
  }: GardenOverlayProps) {
    useEffect(() => {
      layer.setGardenState(gardenState);
    }, [gardenState]);
    const [picture, show] = useState(false);
    const [busy, wait] = useState(false);
    useEffect(() => {
      if (!busy) return;
      const id = setTimeout(() => wait(false), BUBBLE_COOLDOWN_MS);
      return () => clearTimeout(id);
    }, [busy]);
    const [folded, setFolded] = useState(false);
    useEffect(() => {
      setFolded(false);
      show(false);
    }, [gardenState.modeChangedAt]);
    const view = useSyncExternalStore(layer.subscribe, layer.getView);
    const frame = useSyncExternalStore(store.subscribe, store.getState);
    if (!view.active && !finale) return null;
    const reduced = deps.reducedMotion();
    const petalsUrl = urlOf(art.fallingPetals);
    const photoFrames = art.photoFrames
      .map((f) => assetUrl(f.asset, f.file))
      .filter((u): u is string => u !== undefined);

    return (
      <div className="u6-overlay" data-testid="festival-overlay">
        {view.welcome && !reduced && <div className="u6-ceremony-light" aria-hidden="true" />}
        <Hearts pulse={heartPulse ?? 0} />
        <div className="u6-chip" data-testid="festival-chip">
          <span>{finale ? '행진 엔딩' : '✿ 결혼식 축제'}</span>
          <button
            type="button"
            disabled={busy || !sendHeart}
            onClick={() => {
              sendHeart?.();
              wait(true);
            }}
          >
            {finale ? '♥ 두 사람에게 하트 보내기' : '♥ 하트 보내기'}
          </button>
          {!finale && portrait && (
            <button type="button" onClick={() => show(true)}>
              단체사진
            </button>
          )}
        </div>
        {!finale && picture && (
          <div className="u6-picture" role="dialog" aria-label="단체사진">
            {portrait?.(false)}
            <button type="button" onClick={() => show(false)}>
              닫기
            </button>
          </div>
        )}
        {!reduced && art.fallingPetals && petalsUrl && (
          <PetalsOverlay url={petalsUrl} sheet={art.fallingPetals} />
        )}
        {!finale && view.welcome && (
          <WelcomeToast
            background={urlOf(art.welcome)}
            weddingDate={gardenState.weddingInfo.weddingDate}
            onClose={layer.closeWelcome}
          />
        )}
        {!finale && !view.welcome && frame.status === 'playing' && folded && (
          <button className="u6-frame-reopen" type="button" onClick={() => setFolded(false)}>
            축하 액자 펼치기
          </button>
        )}
        {!finale && !view.welcome && frame.status === 'playing' && !folded && (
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
