/** Original pixel-art wish choreography, shared with the deterministic timing tests. */
export const WISH_DURATION_MS = 3000;

const hearts = [
  { x: 0, drift: 0, rise: 55, delay: .08, size: 3 },
  { x: -17, drift: -22, rise: 46, delay: .19, size: 2 },
  { x: 17, drift: 22, rise: 46, delay: .23, size: 2 },
  { x: -7, drift: -18, rise: 61, delay: .37, size: 1 },
  { x: 8, drift: 17, rise: 57, delay: .43, size: 1 },
] as const;
const sparks = [
  [-30, -7], [29, -9], [-43, -25], [42, -28], [-23, -42], [24, -48],
  [-10, -65], [12, -68], [-46, -52], [44, -53],
] as const;
const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function wishFrame(progress: number) {
  const p = clamp(progress);
  return {
    ripple: {
      width: 36 + 64 * clamp(p / .65),
      alpha: Math.sin(Math.PI * clamp(p / .78)) * .72,
    },
    hearts: hearts.flatMap((heart) => {
      const age = (p - heart.delay) / .55;
      if (age <= 0 || age >= 1) return [];
      const rise = 1 - (1 - age) ** 2;
      return [{
        x: Math.round(heart.x + heart.drift * rise),
        y: Math.round(4 - heart.rise * rise),
        size: heart.size,
        alpha: clamp(age / .16) * clamp((1 - age) / .28),
      }];
    }),
    sparks: sparks.flatMap(([x, y], i) => {
      const age = (p - (.10 + (i % 5) * .105)) / .40;
      if (age <= 0 || age >= 1) return [];
      return [{ x, y: Math.round(y - age * 7), size: i % 3 === 0 ? 2 : 1, alpha: Math.sin(age * Math.PI) }];
    }),
  };
}
