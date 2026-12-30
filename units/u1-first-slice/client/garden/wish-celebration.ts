/** Original pixel-art wish choreography, shared with the deterministic timing tests. */
export const WISH_DURATION_MS = 3500;
export const WISH_CAMERA_SETTLE_MS = 300;
export const WISH_WATER_Y = 23;

const hearts = [
  { startX: 0, drift: 0, rise: 64, delay: .07, life: .66, size: 3 },
  { startX: -8, drift: -28, rise: 53, delay: .19, life: .58, size: 2 },
  { startX: 8, drift: 28, rise: 53, delay: .23, life: .58, size: 2 },
  { startX: -5, drift: -20, rise: 72, delay: .34, life: .59, size: 1 },
  { startX: 5, drift: 20, rise: 68, delay: .38, life: .59, size: 1 },
] as const;
const sparks = [
  [-30, -22], [29, -24], [-42, -40], [42, -43], [-23, -57], [24, -63],
  [-10, -78], [12, -80], [-44, -62], [44, -64],
] as const;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
const opacity = (age: number) => smooth(age / .20) * smooth((1 - age) / .32);

/** The jets start at the upper bowl and land in the lower pool. */
export function fountainDrops(time: number, reduced: boolean) {
  return Array.from({length: 12}, (_,i) => {
    const side = i % 2 ? 1 : -1;
    const phase = (time / (reduced ? 2000 : 950) + Math.floor(i/2)/6 + (side > 0 ? .12 : 0)) % 1;
    const t = reduced ? (Math.floor(i/2)+.5)/6 : phase;
    return { x: side * Math.round(10 + 11*t), y: Math.round(19 - 18*t + 36*t*t),
      alpha: .55 + .42 * Math.sin(phase*Math.PI) ** 2 };
  });
}

export function wishFrame(progress: number, reduced = false) {
  // The first 300 ms are reserved for the camera to settle at the fountain.
  const p = clamp((clamp(progress) * WISH_DURATION_MS - WISH_CAMERA_SETTLE_MS) / (WISH_DURATION_MS - WISH_CAMERA_SETTLE_MS));
  if (reduced) {
    const alpha = opacity(p);
    return {
      ripples: [{width: 38+8*p,alpha:alpha*.72}],
      hearts: [{x:0,y:-28-Math.round(5*p),size:2,alpha}],
      sparks: [-1,1].map(side=>({x:side*16,y:-26,size:1,alpha:alpha*(.55+.45*Math.sin(p*Math.PI*2)**2)})),
    };
  }
  return {
    ripples: [0, .15].flatMap(delay => {
      const age = (p - delay) / .70;
      if (age <= 0 || age >= 1) return [];
      return [{ width: 30 + 70 * (1 - (1 - age) ** 2), alpha: opacity(age) * (delay ? .50 : .72) }];
    }),
    hearts: hearts.flatMap((heart, i) => {
      const age = (p - heart.delay) / heart.life;
      if (age <= 0 || age >= 1) return [];
      // Ease gradually out of the water, then decelerate with a little floating sway.
      const rise = Math.sin(age * Math.PI / 2);
      const spread = smooth(age);
      return [{
        x: Math.round(heart.startX + heart.drift * spread + Math.sin(age * Math.PI * 2 + i) * 2 * spread),
        y: Math.round(-2 - heart.rise * rise),
        size: heart.size,
        alpha: opacity(age),
      }];
    }),
    sparks: sparks.flatMap(([endX, endY], i) => {
      const delay = .16 + (i % 5) * .075;
      const age = (p - delay) / .48;
      if (age <= 0 || age >= 1) return [];
      const travel = 1 - (1 - age) ** 1.5;
      // Stars also drift up from the jets, rather than appearing in mid-air.
      return [{ x: Math.round(endX * (.18 + travel * .82)), y: Math.round(endY * travel),
        size: i % 3 === 0 ? 2 : 1,
        alpha: opacity(age) * (.82 + .18 * Math.sin(age * Math.PI * 3) ** 2) }];
    }),
  };
}
