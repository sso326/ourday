import { useState } from 'react';
import { GARDEN_ROOMS, roomMap, roomPortal, MEMORY_GALLERY_POINT, MEMORY_LETTERS_POINT, MEMORY_FOUNTAIN_POINT, ROOM_LABELS, type GardenRoom } from '@contracts/garden-rooms';
import { WORLD_HEIGHT, WORLD_WIDTH, type Position } from '@contracts/garden-realtime';

const TILE_COLORS: Readonly<Record<string, string>> = {
  '#': '#6c8270',
  '.': '#adc29a',
  ',': '#d6a7ad',
  '=': '#ead7a3',
  P: '#f7efe0',
  A: '#f4e7ce',
  M: '#b97b90',
  T: '#547653',
  b: '#759366',
  B: '#a98161',
};

const MAP_TILES = Object.fromEntries(GARDEN_ROOMS.map((room) => [
  room,
  roomMap(room).rows.flatMap((row, y) =>
    [...row].map((tile, x) => <i key={`${x}:${y}`} style={{ backgroundColor: TILE_COLORS[tile] }} />),
  ),
]));

/** Read-only overview from the same collision map used by the garden. */
export function GardenMinimap({ position, room = 'garden', onPortal, portalLabel, hasGallery, hasLetters, destinations = [], journeyLabel, onCancelJourney, onDirection, directionNotice }: {
  position: Position;
  room?: GardenRoom;
  onPortal?: (() => void) | undefined;
  portalLabel?: string;
  hasGallery?: boolean;
  hasLetters?: boolean;
  destinations?: readonly { label: string; action?: (() => void) | undefined }[];
  journeyLabel?: string | undefined;
  onCancelJourney?: () => void;
  onDirection?: ((dx: number, dy: number) => void) | undefined;
  directionNotice?: string;
}) {
  const [expanded, setExpanded] = useState(true);
  const [manual, setManual] = useState(false);
  const portal = roomPortal(room);
  const left = (position.x / WORLD_WIDTH) * 100;
  const top = (position.y / WORLD_HEIGHT) * 100;
  return (
    <aside className="od-minimap" aria-label={`${ROOM_LABELS[room]} 미니맵`}>
      <button
        className="od-minimap-toggle"
        type="button"
        aria-expanded={expanded}
        aria-controls="od-minimap-body"
        onClick={() => setExpanded((value) => !value)}
      >
        <span>{room === 'garden' ? '웨딩정원 지도' : '산책로 지도'}</span>
        <span aria-hidden="true">{expanded ? '−' : '+'}</span>
      </button>
      {expanded && (
        <div id="od-minimap-body">
          <div
            className="od-minimap-grid"
            aria-hidden="true"
            style={{ gridTemplateColumns: `repeat(${roomMap(room).width}, 1fr)` }}
          >
            {MAP_TILES[room]}
            {onPortal && <span className="od-minimap-portal" style={{
              left: `${portal.x / WORLD_WIDTH * 100}%`, top: `${portal.y / WORLD_HEIGHT * 100}%`,
            }} />}
            {hasGallery && <span className="od-minimap-gallery" style={{
              left: `${MEMORY_GALLERY_POINT.x / WORLD_WIDTH * 100}%`, top: `${MEMORY_GALLERY_POINT.y / WORLD_HEIGHT * 100}%`,
            }} />}
            {hasLetters && <span className="od-minimap-gallery od-minimap-letter" style={{ left: `${MEMORY_LETTERS_POINT.x / WORLD_WIDTH * 100}%`, top: `${MEMORY_LETTERS_POINT.y / WORLD_HEIGHT * 100}%` }} />}
            {room === 'memory-walk' && <span className="od-minimap-gallery od-minimap-fountain" style={{ left: `${MEMORY_FOUNTAIN_POINT.x / WORLD_WIDTH * 100}%`, top: `${MEMORY_FOUNTAIN_POINT.y / WORLD_HEIGHT * 100}%` }} />}
            <span
              className="od-minimap-marker"
              data-testid="minimap-marker"
              style={{ left: `${left}%`, top: `${top}%` }}
            />
          </div>
          <div className="od-minimap-legend">
            <span><i className="od-minimap-key" />내 위치</span>
            {onPortal && <span><i className="od-minimap-portal-key" />출입구</span>}
            {hasGallery && <span><i className="od-minimap-gallery-key" />앨범</span>}
            {hasLetters && <span><i className="od-minimap-gallery-key od-minimap-letter" />편지</span>}
            {room === 'memory-walk' && <span><i className="od-minimap-gallery-key od-minimap-fountain" />분수</span>}
          </div>
          <p className="od-map-help">목적지를 누르면 이동해요.</p>
          <button className="od-map-manual-toggle" type="button" aria-expanded={manual} onClick={() => setManual(!manual)}>직접 이동하기 {manual ? "−" : "+"}</button>
          {manual && <div className="od-map-directions" role="group" aria-label="캐릭터 이동">
            {[[0,-1,"위로","↑"],[-1,0,"왼쪽으로","←"],[1,0,"오른쪽으로","→"],[0,1,"아래로","↓"]].map(([dx,dy,label,arrow]) => <button key={String(label)} type="button" aria-label={String(label) + " 이동"} disabled={!onDirection} onClick={() => onDirection?.(Number(dx), Number(dy))}>{arrow}</button>)}
            {directionNotice && <p role="status">{directionNotice}</p>}
          </div>}
          {destinations.length > 0 && <nav className="od-map-destinations" aria-label="산책로 목적지">
            {destinations.map(({label, action}) => <button key={label} type="button" className="od-map-portal-button" onClick={action} disabled={!action}>{label}</button>)}
          </nav>}
        </div>
      )}
      {journeyLabel && <div className="od-map-journey"><p role="status">{journeyLabel}</p><button type="button" className="od-link-button" onClick={onCancelJourney}>이동 취소</button></div>}
      {portalLabel && <button type="button" className="od-map-portal-button" disabled={!onPortal} onClick={onPortal}>{portalLabel}</button>}
    </aside>
  );
}
