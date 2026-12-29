import { useEffect, useState } from 'react';
import { GARDEN_ROOMS, roomMap, roomPortal, MEMORY_GALLERY_POINT, MEMORY_LETTERS_POINT, MEMORY_FOUNTAIN_POINT, MEMORY_PHOTO_POINT, ROOM_LABELS, type GardenRoom } from '@contracts/garden-rooms';
import { WORLD_HEIGHT, WORLD_WIDTH, type Position } from '@contracts/garden-realtime';

const TILE_COLORS: Readonly<Record<string, string>> = {
  '#': '#6c8270', '.': '#adc29a', ',': '#d6a7ad', '=': '#ead7a3',
  P: '#f7efe0', A: '#f4e7ce', M: '#b97b90', T: '#547653', b: '#759366', B: '#a98161',
};
const MAP_TILES = Object.fromEntries(GARDEN_ROOMS.map(room => [
  room,
  roomMap(room).rows.flatMap((row, y) =>
    [...row].map((tile, x) => <i key={`${x}:${y}`} aria-hidden="true" style={{ backgroundColor: TILE_COLORS[tile] }} />),
  ),
]));
const COMPACT_MAP = '(orientation: portrait) and (max-width: 600px), (orientation: landscape) and (max-height: 500px)';
const ICONS = { portal: 'portal.png', album: 'album.png', letter: 'letter.png', fountain: 'fountain.png', photo: 'photo.png' } as const;
type Landmark = keyof typeof ICONS;
type AssetUrl = (id: string, file?: string) => string | undefined;

function LandmarkIcon({ kind, assetUrl, action = false }: { kind: Landmark; assetUrl?: AssetUrl | undefined; action?: boolean }) {
  const actionArt = action && (kind === 'album' || kind === 'photo') ? assetUrl?.('UI-003', `icon-${kind}.png`) : undefined;
  const src = actionArt ?? assetUrl?.('UI-005', ICONS[kind]);
  return src ? <img className={actionArt ? "od-map-pixel-icon od-map-action-icon" : "od-map-pixel-icon"} src={src} alt="" draggable={false} /> : <i className={`od-map-icon-fallback od-map-${kind}`} aria-hidden="true" />;
}
const location = ({ x, y }: Position) => ({ left: `${x / WORLD_WIDTH * 100}%`, top: `${y / WORLD_HEIGHT * 100}%` });

/** Overview and destination shortcuts share the real collision map. */
export function GardenMinimap({ position, room = 'garden', onPortal, portalLabel, hasGallery, hasLetters, hasPhotoZone, assetUrl, destinations = [], journeyLabel, onCancelJourney }: {
  position: Position;
  room?: GardenRoom;
  onPortal?: (() => void) | undefined;
  portalLabel?: string;
  hasGallery?: boolean;
  hasLetters?: boolean;
  hasPhotoZone?: boolean;
  assetUrl?: AssetUrl;
  destinations?: readonly { label: string; icon?: Landmark; action?: (() => void) | undefined }[];
  journeyLabel?: string | undefined;
  onCancelJourney?: () => void;
}) {
  // On phones, keep the map visible without opening the redundant destination list.
  const [compact, setCompact] = useState(() => window.matchMedia?.(COMPACT_MAP).matches ?? false);
  const [expanded, setExpanded] = useState(() => !window.matchMedia?.(COMPACT_MAP).matches);
  useEffect(() => {
    const media = window.matchMedia?.(COMPACT_MAP);
    const onChange = (event: MediaQueryListEvent) => { setCompact(event.matches); setExpanded(!event.matches); };
    media?.addEventListener?.('change', onChange);
    return () => media?.removeEventListener?.('change', onChange);
  }, []);
  const landmarks: { kind: Landmark; point: Position; label: string }[] = [
    ...(portalLabel ? [{ kind: 'portal' as const, point: roomPortal(room), label: '출입구' }] : []),
    ...(hasGallery ? [{ kind: 'album' as const, point: MEMORY_GALLERY_POINT, label: '앨범' }] : []),
    ...(hasLetters ? [{ kind: 'letter' as const, point: MEMORY_LETTERS_POINT, label: '편지' }] : []),
    ...(hasPhotoZone ? [{ kind: 'photo' as const, point: MEMORY_PHOTO_POINT, label: '포토존' }] : []),
    ...(room === 'memory-walk' ? [{ kind: 'fountain' as const, point: MEMORY_FOUNTAIN_POINT, label: '분수' }] : []),
  ];
  // The full-width entrance button is the doorway action; the small marker is informational.
  const shortcutFor = (kind: Landmark) => destinations.find(destination => destination.icon === kind);
  const detailDestinations = destinations.filter(destination => destination.icon !== 'fountain');
  return (
    <aside className="od-minimap" aria-label={`${ROOM_LABELS[room]} 미니맵`}>
      <button className="od-minimap-toggle" type="button" aria-expanded={expanded} aria-controls="od-minimap-details" onClick={() => setExpanded(value => !value)}>
        <span>{room === 'garden' ? '웨딩정원 지도' : '산책로 지도'}</span>
        <span aria-hidden="true">{expanded ? '−' : '+'}</span>
      </button>
      {(expanded || compact) && (
        <div id="od-minimap-body">
          <div className="od-minimap-grid" role="group" aria-label="지도에서 목적지 선택" style={{ gridTemplateColumns: `repeat(${roomMap(room).width}, 1fr)` }}>
            {MAP_TILES[room]}
            {landmarks.map(({ kind, point, label }) => {
              const shortcut = shortcutFor(kind);
              const className = `od-map-landmark od-map-landmark-${kind}`;
              return shortcut
                ? <button key={kind} className={className} type="button" style={location(point)} aria-label={`지도에서 ${shortcut.label} 이동`} title={shortcut.label} disabled={!shortcut.action} onClick={shortcut.action}><LandmarkIcon kind={kind} assetUrl={assetUrl} /></button>
                : <span key={kind} className={className} style={location(point)} title={label}><LandmarkIcon kind={kind} assetUrl={assetUrl} /></span>;
            })}
            <span className="od-minimap-marker" data-testid="minimap-marker" style={location(position)} />
          </div>
          <div id="od-minimap-details" hidden={!expanded}><div className="od-minimap-legend">
            <span><i className="od-minimap-key" />내 위치</span>
            {landmarks.map(({ kind, label }) => <span key={kind}><LandmarkIcon kind={kind} assetUrl={assetUrl} />{label}</span>)}
          </div>
          {detailDestinations.length > 0 && <nav className="od-map-destinations" aria-label="산책로 목적지">
            {detailDestinations.map(({label, icon, action}) => <button key={label} type="button" className="od-map-portal-button" onClick={action} disabled={!action}>{icon && <LandmarkIcon kind={icon} assetUrl={assetUrl} action />}{label}</button>)}
          </nav>}</div>
        </div>
      )}
      {journeyLabel && <div className="od-map-journey"><p role="status">{journeyLabel}</p><button type="button" className="od-link-button" onClick={onCancelJourney}>이동 취소</button></div>}
      {portalLabel && <button type="button" className="od-map-portal-button" disabled={!onPortal} onClick={onPortal}><LandmarkIcon kind="portal" assetUrl={assetUrl} />{portalLabel}</button>}
    </aside>
  );
}
