/** Shared 6-column, 3-row avatar sheet. Left mirrors the authored right row. */
export type Facing = 'front' | 'back' | 'right' | 'left';
export function facingFor(dx: number, dy: number, last: Facing): Facing {
  if (Math.abs(dx) + Math.abs(dy) < 0.001) return last;
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'back' : 'front');
}
export function avatarFrame(facing: Facing, moving: boolean, elapsed: number, reduced: boolean) {
  const row = facing === 'front' ? 0 : facing === 'back' ? 1 : 2;
  const column = reduced ? 0 : moving ? 2 + Math.floor(elapsed / 150) % 4 : Math.floor(elapsed / 500) % 2;
  return { name: `pose-${row}-${column}`, flipX: facing === 'left' };
}

/** Walking is tied to distance, not frame timing: short steps and slow devices
 * still show a stride. Reduced motion keeps two functional poses without bobbing. */
export function walkingPose(facing: Facing, distance: number, reduced: boolean) {
  const step = Math.floor(Math.max(0, distance) / 7) % 4;
  const row = facing === 'front' ? 0 : facing === 'back' ? 1 : 2;
  const column = reduced ? 2 + (Math.floor(step / 2) * 2) : 2 + step;
  return { name: `pose-${row}-${column}`, flipX: facing === 'left', offsetY: reduced ? 0 : (step % 2 ? -1 : 0) };
}

/** An anchored two-person dance: inward-facing joined hands, side steps and
 * a small turn. Reduced motion uses slow poses without translation. */
const COUPLE_DANCE = [1, 2, 3, 4, 1, 5, 6, 7, 1, 8, 1, 9, 1] as const;
export function coupleDanceFrame(near: boolean, elapsed: number, reduced = false): number {
  if (!near) return 0;
  if (reduced) return [1, 3, 1, 6, 8, 9][Math.floor(Math.max(0, elapsed) / 720) % 6]!;
  return COUPLE_DANCE[Math.floor(Math.max(0, elapsed) / 300) % COUPLE_DANCE.length]!;
}
