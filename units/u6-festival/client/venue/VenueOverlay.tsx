/**
 * The venue screen's frame spot (frontend-components VenueOverlay; BR3.3, BR3.4, BR3.6):
 * "곧 두 사람의 매화가 핍니다" before, the celebration frame during the Festival (no
 * controls, big text, the landscape FES-002 card), "와 주셔서 고맙습니다" after. With nothing
 * to show during the Festival, only the garden shows (BR1.8). It keeps what it shows when
 * the connection drops.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { GardenOverlayProps } from '@contracts/guest-app-slots';
import { Hearts, Finale } from '../CelebrationEffects';
import { isRehearsal } from '../rehearsal';
import { PetalsOverlay } from '../PetalsOverlay';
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

  const demo = typeof window !== 'undefined' && isRehearsal(window.location);
  const stages = [
    '식 전',
    '개화와 춤',
    '축하 액자',
    '단체사진',
    '행진 엔딩',
    '감사 인사',
    '추억 정원',
  ];
  const samples = [
    {
      kind: 'message' as const,
      messageId: 'demo1',
      nickname: '하객 예시',
      text: '진용아, 소정아! 오늘처럼 서로를 보며 오래오래 웃길 바라.',
    },
    {
      kind: 'message' as const,
      messageId: 'demo2',
      nickname: '하객 예시',
      text: '두 사람의 봄을 함께 맞이할 수 있어서 참 행복해요.',
    },
  ];
  return function VenueOverlay({ gardenState, portrait, heartPulse, finale }: GardenOverlayProps) {
    const [stage, setStage] = useState(0);
    const [replay, setReplay] = useState(0);
    const [running, setRunning] = useState(false);
    const [sample, setSample] = useState(0);
    useEffect(() => {
      if (!demo) {
        venue.setGardenState(gardenState);
        layer.setGardenState(gardenState);
        return;
      }
      // Both scenes use Festival mode. A fresh entrance must restart the tree and dance.
      if (stage === 1)
        layer.setGardenState({ ...gardenState, mode: 'normal', festivalEndedAt: null });
      layer.setGardenState(
        {
          ...gardenState,
          mode: stage === 6 ? 'memory' : stage > 0 && stage < 4 ? 'festival' : 'normal',
          festivalEndedAt: stage >= 4 ? '2027-02-27T05:00:00.000Z' : null,
        },
        stage > 0 && stage < 4,
      );
    }, [gardenState, stage, replay]);
    useEffect(() => {
      if (!demo || running || stage !== 4) return;
      const timer = setTimeout(() => setStage(5), 20000);
      return () => clearTimeout(timer);
    }, [stage, running, replay]);
    useEffect(() => {
      if (!demo || !running) return;
      if (stage === 6) {
        setRunning(false);
        return;
      }
      const timer = setTimeout(
        () => setStage(stage + 1),
        [2500, 6200, 8500, 6500, 8000, 5200][stage],
      );
      return () => clearTimeout(timer);
    }, [stage, running, replay]);
    useEffect(() => {
      if (!demo || stage !== 2) return;
      setSample(0);
      const timer = setInterval(() => setSample((i) => (i + 1) % samples.length), 4200);
      return () => clearInterval(timer);
    }, [stage]);
    const live = useSyncExternalStore(venue.subscribe, venue.getState);
    const frame = useSyncExternalStore(frames.subscribe, frames.getState);
    const view = demo ? (stage === 0 ? 'before' : stage < 4 ? 'festival' : 'thanks') : live.view;
    const petals = art.fallingPetals && assetUrl(art.fallingPetals.asset, art.fallingPetals.file);
    const memory = demo ? stage === 6 : gardenState.mode === 'memory';
    const ending = view === 'thanks' && !memory && (demo ? stage === 4 : finale);
    const [livePhoto, setPhoto] = useState(false);
    const [demoPulse, beat] = useState(0);
    useEffect(() => {
      if (!demo || (stage !== 4 && (stage < 1 || stage > 2))) return;
      const timer = setInterval(() => beat((n) => n + 1), 1900);
      return () => clearInterval(timer);
    }, [stage]);
    useEffect(() => {
      setPhoto(false);
      if (demo || view !== 'festival' || !gardenState.modeChangedAt) return;
      const delay = Date.parse(gardenState.modeChangedAt) + 30000 - Date.now();
      if (!Number.isFinite(delay) || delay <= -9000 || delay > 60000) return;
      const start = setTimeout(() => setPhoto(true), Math.max(delay, 0));
      const end = setTimeout(() => setPhoto(false), delay + 9000);
      return () => {
        clearTimeout(start);
        clearTimeout(end);
      };
    }, [view, gardenState.modeChangedAt]);
    const picture = portrait && (demo ? stage === 3 : livePhoto);
    if (view === null) return null;

    return (
      <div className="u6-venue" data-testid="venue-overlay" data-view={view} data-demo={demo}>
        {view === 'festival' && (
          <div key={replay} className="u6-ceremony-light" aria-hidden="true" />
        )}
        {view === 'festival' && !deps.reducedMotion() && petals && art.fallingPetals && (
          <PetalsOverlay url={petals} sheet={art.fallingPetals} />
        )}
        {(ending || (view === 'festival' && !picture)) && (
          <Hearts pulse={demo ? demoPulse : (heartPulse ?? 0)} />
        )}
        {view === 'festival' && picture && <div className="u6-picture">{portrait?.(demo)}</div>}
        {view === 'thanks' && !memory && (
          <div
            key={ending ? 'exit-' + replay : 'thanks'}
            className={ending ? 'u6-exit-petals' : ''}
          >
            <Finale />
          </div>
        )}
        {demo && (
          <nav className="u6-rehearsal" aria-label="리허설 장면">
            <strong>리허설</strong>
            {stages.map((label, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={stage === i}
                onClick={() => {
                  setRunning(false);
                  if (i === 1 || i === 4) setReplay((n) => n + 1);
                  setStage(i);
                }}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                if (stage === 6) setStage(0);
                setRunning(!running);
              }}
            >
              {running ? '자동 진행 끄기' : '자동 재생'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setStage(0);
              }}
            >
              처음으로
            </button>
          </nav>
        )}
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
        {view === 'thanks' && demo && memory && (
          <div className="u6-venue-card u6-venue-stage">
            <p>함께 가꾼 정원이 남아 있어요</p>
            <small>꽃과 사진, 축하 메시지를 다시 만나보세요</small>
          </div>
        )}
        {ending && (
          <div className="u6-venue-card u6-venue-stage" data-testid="venue-finale">
            <p>우리의 첫걸음에 하트를 보내 주세요</p>
            <small>{demo ? '행진 엔딩 리허설' : '웨딩정원에서 하트 보내기를 눌러 주세요'}</small>
          </div>
        )}
        {view === 'thanks' && !ending && !(demo && memory) && (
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
        {view === 'festival' && !picture && (demo ? stage === 2 : frame.status === 'playing') && (
          <CelebrationFrame
            variant="venue"
            items={demo ? samples : frame.items}
            index={demo ? sample : frame.index}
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
