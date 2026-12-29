/** Two independent, same-size garden coordinate spaces; persisted flowers belong to garden only. */
import { GARDEN_MAP, parseGardenMap, tileCenter, type GardenMap } from './garden-map';
import { TILE_SIZE, type Position } from './garden-realtime';

export const GARDEN_ROOMS = ['garden', 'memory-walk'] as const;
export type GardenRoom = (typeof GARDEN_ROOMS)[number];
export const MEMORY_WALK_SOCKET_PATH = '/ws/garden/memory-walk';
export const GARDEN_RETURN_SOCKET_PATH = '/ws/garden/from-memory-walk';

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
  garden: '웨딩정원',
  'memory-walk': '추억 산책로',
};
export function roomMap(room: GardenRoom): GardenMap {
  return room === 'memory-walk' ? MEMORY_WALK_MAP : GARDEN_MAP;
}
export function otherRoom(room: GardenRoom): GardenRoom {
  return room === 'garden' ? 'memory-walk' : 'garden';
}
/** East path gate, separate from the wedding entrance; no flower plot changes. */
export function roomPortal(room: GardenRoom): Position {
  return room === 'garden' ? tileCenter({ x: 30, y: 10 }) : roomMap(room).entryPosition;
}
export function nearRoomPortal(room: GardenRoom, position: Position): boolean {
  const portal = roomPortal(room);
  return Math.hypot(position.x - portal.x, position.y - portal.y) <= TILE_SIZE * 2;
}
/** Independent destinations around the walkable memory loop. */
export const MEMORY_GALLERY_POINT = tileCenter({ x: 10, y: 5 });
export const MEMORY_LETTERS_POINT = tileCenter({ x: 8, y: 12 });
/** On the garden's existing west path; all three fountain rows remain paths. */
export const GARDEN_FOUNTAIN_POINT = tileCenter({ x: 7, y: 10 });
/** Walkable pose spot directly below the backdrop (the M footprint stays blocked). */
export const MEMORY_PHOTO_POINT = tileCenter({ x: 19, y: 9 });
export function nearMemoryPoint(position: Position, point: Position): boolean {
  return Math.hypot(position.x - point.x, position.y - point.y) <= TILE_SIZE * 2;
}
export function nearMemoryGallery(position: Position): boolean {
  return nearMemoryPoint(position, MEMORY_GALLERY_POINT);
}

/** Arrive close enough that the full wish celebration is visible around the fountain. */
export function nearGardenFountain(position: Position): boolean {
  return Math.hypot(position.x - GARDEN_FOUNTAIN_POINT.x, position.y - GARDEN_FOUNTAIN_POINT.y) <= TILE_SIZE;
}
