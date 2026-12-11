import { describe, expect, it } from 'vitest';
import { GARDEN_MAP } from '../../domain/garden-map';
import {
  checkMove,
  initialMoverState,
  type MoveCheck,
  type MoverState,
} from '../../domain/move-guard';

const ENTRY = { x: 560, y: 528 };
const T0 = 10_000;

function accept(check: MoveCheck): MoverState {
  if (!check.accepted) throw new Error(`expected accepted, got ${check.reason}`);
  return check.state;
}

describe('BR5.4-BR5.7 checkMove', () => {
  it('accepts a small step on a walkable tile', () => {
    const r = checkMove(initialMoverState(ENTRY, T0), { x: 560, y: 510 }, T0, GARDEN_MAP);
    expect(r).toMatchObject({ accepted: true, position: { x: 560, y: 510 } });
  });

  it('BR5.4 drops coordinates outside the world, decimals and bad shapes', () => {
    const s = initialMoverState(ENTRY, T0);
    expect(checkMove(s, { x: 1152, y: 10 }, T0, GARDEN_MAP)).toEqual({
      accepted: false,
      reason: 'OUT_OF_BOUNDS',
    });
    expect(checkMove(s, { x: -1, y: 10 }, T0, GARDEN_MAP)).toMatchObject({ accepted: false });
    expect(checkMove(s, { x: 559.5, y: 528 }, T0, GARDEN_MAP)).toMatchObject({
      reason: 'OUT_OF_BOUNDS',
    });
    expect(checkMove(s, 'left', T0, GARDEN_MAP)).toMatchObject({ reason: 'OUT_OF_BOUNDS' });
  });

  it('BR5.5 drops a move onto a blocked tile (arch pillar)', () => {
    const r = checkMove(initialMoverState(ENTRY, T0), { x: 540, y: 528 }, T0, GARDEN_MAP);
    expect(r).toEqual({ accepted: false, reason: 'BLOCKED_TILE' });
  });

  it('BR5.6 drops the 11th accepted move within one second and accepts again after a second', () => {
    let s = initialMoverState(ENTRY, T0);
    for (let i = 1; i <= 10; i += 1)
      s = accept(checkMove(s, { x: 560, y: 528 - i }, T0 + i, GARDEN_MAP));
    expect(checkMove(s, { x: 560, y: 517 }, T0 + 11, GARDEN_MAP)).toEqual({
      accepted: false,
      reason: 'RATE_LIMITED',
    });
    expect(checkMove(s, { x: 560, y: 517 }, T0 + 1_001, GARDEN_MAP)).toMatchObject({
      accepted: true,
    });
  });

  it('honours a configured maxMovesPerSecond', () => {
    const config = {
      maxMovesPerSecond: 2,
      walkSpeedPxPerSecond: 128,
      speedSlackFactor: 1.5,
      speedSlackPx: 32,
    };
    let s = initialMoverState(ENTRY, T0);
    s = accept(checkMove(s, { x: 560, y: 527 }, T0, GARDEN_MAP, config));
    s = accept(checkMove(s, { x: 560, y: 526 }, T0, GARDEN_MAP, config));
    expect(checkMove(s, { x: 560, y: 525 }, T0, GARDEN_MAP, config)).toMatchObject({
      reason: 'RATE_LIMITED',
    });
  });

  it('BR5.7 drops a teleport and allows the same distance after enough time', () => {
    const s = initialMoverState(ENTRY, T0);
    // 198 px with no time passed (to the plum island grass): allowed is only 32 px.
    expect(checkMove(s, { x: 560, y: 330 }, T0, GARDEN_MAP)).toEqual({
      accepted: false,
      reason: 'TOO_FAST',
    });
    // After 1.1 s allowed is 128 * 1.1 * 1.5 + 32 = 243.2 px.
    expect(checkMove(s, { x: 560, y: 330 }, T0 + 1_100, GARDEN_MAP)).toMatchObject({
      accepted: true,
    });
  });

  it('BR5.7 compares the next move with the last accepted position, not the dropped one', () => {
    let s = initialMoverState(ENTRY, T0);
    s = accept(checkMove(s, { x: 560, y: 510 }, T0 + 100, GARDEN_MAP));
    expect(checkMove(s, { x: 560, y: 200 }, T0 + 150, GARDEN_MAP)).toMatchObject({
      accepted: false,
    });
    // 20 px from (560, 510), not from the dropped (560, 200).
    expect(checkMove(s, { x: 560, y: 490 }, T0 + 150, GARDEN_MAP)).toMatchObject({
      accepted: true,
    });
    expect(s.position).toEqual({ x: 560, y: 510 });
  });
});
