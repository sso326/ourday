/**
 * Server move checks BR5.4-BR5.7, in this order: integer and in range, walkable
 * tile, at most N accepted moves in the last second, reachable at walking speed.
 * Time is passed in (monotonic ms) so tests can move it.
 */
import {
  DEFAULT_MAX_MOVES_PER_SECOND,
  positionSchema,
  type Position,
} from '@contracts/garden-realtime';
import { isWalkable, tileOf, type GardenMap } from './garden-map';

export interface MoveGuardConfig {
  /** BR5.6 (configurable, default 10). */
  readonly maxMovesPerSecond: number;
  /** BR5.7: 4 tiles per second (Proposed). */
  readonly walkSpeedPxPerSecond: number;
  readonly speedSlackFactor: number;
  readonly speedSlackPx: number;
}

export const DEFAULT_MOVE_GUARD_CONFIG: MoveGuardConfig = {
  maxMovesPerSecond: DEFAULT_MAX_MOVES_PER_SECOND,
  walkSpeedPxPerSecond: 128,
  speedSlackFactor: 1.5,
  speedSlackPx: 32,
};

export interface MoverState {
  readonly position: Position;
  /** Monotonic ms of the last accepted move (or of joining). */
  readonly lastAcceptedAtMs: number;
  /** Monotonic ms of accepted moves in the last second. */
  readonly recentMoveTimesMs: readonly number[];
}

export type MoveRejection = 'OUT_OF_BOUNDS' | 'BLOCKED_TILE' | 'RATE_LIMITED' | 'TOO_FAST';

export type MoveCheck =
  | { readonly accepted: true; readonly position: Position; readonly state: MoverState }
  | { readonly accepted: false; readonly reason: MoveRejection };

const WINDOW_MS = 1_000;

export function initialMoverState(position: Position, nowMs: number): MoverState {
  return { position, lastAcceptedAtMs: nowMs, recentMoveTimesMs: [] };
}

export function checkMove(
  state: MoverState,
  candidate: unknown,
  nowMs: number,
  map: GardenMap,
  config: MoveGuardConfig = DEFAULT_MOVE_GUARD_CONFIG,
): MoveCheck {
  const parsed = positionSchema.safeParse(candidate);
  if (!parsed.success) return { accepted: false, reason: 'OUT_OF_BOUNDS' };
  const position = { x: parsed.data.x, y: parsed.data.y };

  if (!isWalkable(map, tileOf(position))) return { accepted: false, reason: 'BLOCKED_TILE' };

  const recent = state.recentMoveTimesMs.filter((t) => t > nowMs - WINDOW_MS);
  if (recent.length >= config.maxMovesPerSecond) return { accepted: false, reason: 'RATE_LIMITED' };

  const elapsedSeconds = Math.max(0, nowMs - state.lastAcceptedAtMs) / 1_000;
  const allowed =
    config.walkSpeedPxPerSecond * elapsedSeconds * config.speedSlackFactor + config.speedSlackPx;
  const distance = Math.hypot(position.x - state.position.x, position.y - state.position.y);
  if (distance > allowed) return { accepted: false, reason: 'TOO_FAST' };

  return {
    accepted: true,
    position,
    state: { position, lastAcceptedAtMs: nowMs, recentMoveTimesMs: [...recent, nowMs] },
  };
}
