/**
 * Sends the walking avatar's position (W3-2): at most `maxPerSecond` times in any
 * one-second window, nothing while standing still, and the final stop position once.
 * Called every frame by the garden scene.
 */
import type { Position } from '@contracts/garden-realtime';
import { DEFAULT_MAX_MOVES_PER_SECOND } from '@contracts/garden-realtime';

export interface MoveSender {
  /** Offer the current position; it is sent only when it changed and the rate allows. */
  update(position: Position, nowMs: number): boolean;
}

export function createMoveSender(
  send: (position: Position) => void,
  maxPerSecond: number = DEFAULT_MAX_MOVES_PER_SECOND,
): MoveSender {
  const minGapMs = 1000 / maxPerSecond;
  let sentTimes: number[] = [];
  let last: Position | null = null;

  return {
    update(position, nowMs) {
      const rounded = { x: Math.round(position.x), y: Math.round(position.y) };
      if (last && last.x === rounded.x && last.y === rounded.y) return false;
      sentTimes = sentTimes.filter((t) => t > nowMs - 1000);
      const lastAt = sentTimes[sentTimes.length - 1];
      if (sentTimes.length >= maxPerSecond) return false;
      if (lastAt !== undefined && nowMs - lastAt < minGapMs) return false;
      sentTimes.push(nowMs);
      last = rounded;
      send(rounded);
      return true;
    },
  };
}
