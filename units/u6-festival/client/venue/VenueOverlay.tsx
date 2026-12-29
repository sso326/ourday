/**
 * The venue screen's frame spot (frontend-components VenueOverlay; BR3.3, BR3.4, BR3.6):
 * "곧 두 사람의 매화가 핍니다" before, the celebration frame during the Festival (no
 * controls, big text, the landscape FES-002 card), "와 주셔서 고맙습니다" after. With nothing
 * to show during the Festival, only the garden shows (BR1.8). It keeps what it shows when
 * the connection drops.
 */
import { useEffect, useSyncExternalStore } from 'react';
import type { GardenOverlayProps } from '@contracts/guest-app-slots';
import type { AssetUrl } from '../asset-url';
import { CelebrationFrame } from '../CelebrationFrame';
import { COPY } from '../copy';
import type { FestivalArtSlots } from '../festival-art-slots';
import type { FestivalLayer } from '../festival-layer';
import type { VenueStore } from './venue-store';

export const VENUE_PAGE_PATH = '/admin/venue';

export interface VenueOverlayDeps {
  readonly venue: VenueStore;
  readonly layer: FestivalLayer;
  readonly art: FestivalArtSlots;
  readonly assetUrl: AssetUrl;
  readonly reducedMotion: () => boolean;
}

export function createVenueOverlay(deps: VenueOverlayDeps) {
  const { venue, layer, art, assetUrl } = deps;
  const frames = venue.frames;

  return function VenueOverlay({ gardenState }: GardenOverlayProps) {
    useEffect(() => {
      venue.setGardenState(gardenState);
      layer.setGardenState(gardenState);
    }, [gardenState]);
    const { view } = useSyncExternalStore(venue.subscribe, venue.getState);
    const frame = useSyncExternalStore(frames.subscribe, frames.getState);
    if (view === null) return null;

    return (
      <div className="u6-venue" data-testid="venue-overlay" data-view={view}>
        {(view === 'before' || view === 'festival' || view === 'thanks') && (
          <header className="u6-venue-heading">
            <span>OUR DAY · {gardenState.weddingInfo.weddingDate.replaceAll('-', '.')}</span>
            <strong>
              진용 <span aria-hidden="true">♥</span> 소정
            </strong>
          </header>
        )}
        {view === 'before' && (
          <div className="u6-venue-card u6-venue-stage">
            <p data-testid="venue-before">{COPY.venue.before}</p>
            <small>두 사람의 새로운 시작을 함께 기다려요</small>
          </div>
        )}
        {view === 'thanks' && (
          <div className="u6-venue-card u6-venue-stage">
            <p data-testid="venue-thanks">{COPY.venue.thanks}</p>
            <small>여러분의 마음으로 완성된 우리의 날</small>
          </div>
        )}
        {view === 'locked' && (
          <div className="u6-venue-card u6-venue-locked" data-testid="venue-locked" role="alert">
            {COPY.venue.locked}
            <a href={VENUE_PAGE_PATH}>{COPY.venue.relogin}</a>
          </div>
        )}
        {view === 'festival' && frame.status === 'playing' && (
          <CelebrationFrame
            variant="venue"
            items={frame.items}
            index={frame.index}
            paused={false}
            motion={deps.reducedMotion() ? 'none' : 'turn'}
            messageBackground={
              art.messageLandscape
                ? assetUrl(art.messageLandscape.asset, art.messageLandscape.file)
                : undefined
            }
            photoFrames={art.photoFrames
              .map((f) => assetUrl(f.asset, f.file))
              .filter((u): u is string => u !== undefined)}
            onPhotoError={frames.photoFailed}
          />
        )}
      </div>
    );
  };
}
