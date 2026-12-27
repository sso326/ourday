import { useState } from 'react';
import { GARDEN_MAP } from '@contracts/garden-map';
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

const MAP_TILES = GARDEN_MAP.rows.flatMap((row, y) =>
  [...row].map((tile, x) => <i key={`${x}:${y}`} style={{ backgroundColor: TILE_COLORS[tile] }} />),
);

/** Read-only overview from the same collision map used by the garden. */
export function GardenMinimap({ position }: { position: Position }) {
  const [expanded, setExpanded] = useState(true);
  const left = (position.x / WORLD_WIDTH) * 100;
  const top = (position.y / WORLD_HEIGHT) * 100;
  return (
    <aside className="od-minimap" aria-label="정원 미니맵">
      <button
        className="od-minimap-toggle"
        type="button"
        aria-expanded={expanded}
        aria-controls="od-minimap-body"
        onClick={() => setExpanded((value) => !value)}
      >
        <span>정원 지도</span>
        <span aria-hidden="true">{expanded ? '−' : '+'}</span>
      </button>
      {expanded && (
        <div id="od-minimap-body">
          <div
            className="od-minimap-grid"
            aria-hidden="true"
            style={{ gridTemplateColumns: `repeat(${GARDEN_MAP.width}, 1fr)` }}
          >
            {MAP_TILES}
            <span
              className="od-minimap-marker"
              data-testid="minimap-marker"
              style={{ left: `${left}%`, top: `${top}%` }}
            />
          </div>
          <div className="od-minimap-legend">
            <span className="od-minimap-key" /> 내 위치
          </div>
        </div>
      )}
    </aside>
  );
}
