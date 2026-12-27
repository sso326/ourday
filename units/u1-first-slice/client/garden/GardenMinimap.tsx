import { useState } from 'react';
import { GARDEN_ROOMS, roomMap, roomPortal, ROOM_LABELS, type GardenRoom } from '@contracts/garden-rooms';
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
export function GardenMinimap({ position, room = 'garden', onPortal, portalLabel, onGallery }: {
  position: Position;
  room?: GardenRoom;
  onPortal?: (() => void) | undefined;
  portalLabel?: string;
  onGallery?: (() => void) | undefined;
}) {
  const [expanded, setExpanded] = useState(true);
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
        <span>{room === 'garden' ? '정원 지도' : '산책로 지도'}</span>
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
            <span
              className="od-minimap-marker"
              data-testid="minimap-marker"
              style={{ left: `${left}%`, top: `${top}%` }}
            />
          </div>
          <div className="od-minimap-legend">
            <span className="od-minimap-key" /> 내 위치 {onPortal && <><span className="od-minimap-portal-key" /> 출입구</>}
          </div>
        </div>
      )}
      {portalLabel && <button type="button" className="od-map-portal-button" disabled={!onPortal} onClick={onPortal}>{portalLabel}</button>}
      {onGallery && <button type="button" className="od-map-gallery-button" onClick={onGallery}>하객 사진 전시</button>}
    </aside>
  );
}
