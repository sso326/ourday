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
