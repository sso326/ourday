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

/** A gentle, staggered bow at the photo zone, with feet fixed to the ground. */
export function coupleBow(elapsed: number, stagger = 0, reduced = false) {
  const age = (elapsed - stagger) / 1150;
  if (reduced || age <= 0 || age >= 1) return 0;
  const phase = Math.min(1, age / .31, (1 - age) / .39);
  return phase * phase * (3 - 2 * phase);
}

/** Continuous, front-facing hand wave. No waiting period, no body scale or
 * position change. Reduced motion keeps a slower two-pose greeting. */
export function coupleGreetingFrame(near: boolean, elapsed: number, stagger = 0, reduced = false) {
  if (!near) return 0;
  const age = Math.max(0, elapsed - stagger);
  const frames = reduced ? [2, 3] : [1, 2, 3, 2, 3, 2];
  return frames[Math.floor(age / (reduced ? 650 : 230)) % frames.length]!;
}
