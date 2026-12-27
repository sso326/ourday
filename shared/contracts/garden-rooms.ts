/** Two independent, same-size garden coordinate spaces; persisted flowers belong to garden only. */
import { GARDEN_MAP, parseGardenMap, tileCenter, type GardenMap } from './garden-map';
import { TILE_SIZE, type Position } from './garden-realtime';

export const GARDEN_ROOMS = ['garden', 'memory-walk'] as const;
export type GardenRoom = (typeof GARDEN_ROOMS)[number];
export const MEMORY_WALK_SOCKET_PATH = '/ws/garden/memory-walk';

const memoryRows = [
  '####################################',
  '#..................................#',
  '#...TT....,..............,....TT...#',
  '#......b....................b......#',
  '#.......====================.......#',
  '#......======================......#',
  '#......===....,......,...===.......#',
  '#......===.....TT........===.......#',
  '#......===.........M.....===.......#',
  '#......===..BB........BB.===.......#',
  '#......===...............===.......#',
  '#......======================......#',
  '#.......====================.......#',
  '#..............======..............#',
  '#....,....b....======....b....,....#',
  '#...............===................#',
  '#...............PAP................#',
  '####################################',
];
export const MEMORY_WALK_MAP = parseGardenMap(memoryRows);
export const ROOM_LABELS: Record<GardenRoom, string> = {
  garden: '축하의 정원',
  'memory-walk': '추억 산책로',
};
export function roomMap(room: GardenRoom): GardenMap {
  return room === 'memory-walk' ? MEMORY_WALK_MAP : GARDEN_MAP;
}
export function otherRoom(room: GardenRoom): GardenRoom {
  return room === 'garden' ? 'memory-walk' : 'garden';
}
/** The existing entry arch doubles as the connection point; no flower tile changes. */
export function roomPortal(room: GardenRoom): Position {
  return roomMap(room).entryPosition;
}
export function nearRoomPortal(room: GardenRoom, position: Position): boolean {
  const portal = roomPortal(room);
  return Math.hypot(position.x - portal.x, position.y - portal.y) <= TILE_SIZE * 2;
}
/** The gallery stand sits beside the central path, not on a flower plot. */
export const MEMORY_GALLERY_POINT = tileCenter({ x: 18, y: 11 });
