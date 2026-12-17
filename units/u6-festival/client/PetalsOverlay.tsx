/**
 * Plum petals falling over the garden while the Festival is on (BR2.5), from the approved
 * GAR-010 falling sheet (4 frames of 16 x 16, played in order, drawn at 2x, pixelated).
 * Not drawn with reduced motion (BR2.6) and never in the way of a tap.
 */
import type { CSSProperties } from 'react';
import type { SheetArt } from './festival-art-slots';

/** Fixed spots so every screen looks the same and nothing is random in a test. */
const PETALS = [
  { left: 8, delay: 0, duration: 9 },
  { left: 22, delay: 3.2, duration: 11 },
  { left: 37, delay: 1.4, duration: 10 },
  { left: 53, delay: 5.1, duration: 12 },
  { left: 68, delay: 2.3, duration: 9.5 },
  { left: 84, delay: 4.4, duration: 11.5 },
] as const;

export interface PetalsOverlayProps {
  readonly url: string;
  readonly sheet: SheetArt;
}

export function PetalsOverlay({ url, sheet }: PetalsOverlayProps) {
  const size = sheet.frameSize * 2;
  return (
    <div className="u6-petals" data-testid="festival-petals" aria-hidden="true">
      {PETALS.map((petal, i) => (
        <span
          key={i}
          className="u6-petal"
          style={
            {
              left: `${petal.left}%`,
              width: `${size}px`,
              height: `${size}px`,
              backgroundImage: `url("${url}")`,
              backgroundSize: `${size * sheet.frames}px ${size}px`,
              animationDelay: `${petal.delay}s, ${petal.delay}s`,
              animationDuration: `${petal.duration}s, 0.8s`,
              // The CSS plays the sheet in 4 steps (GAR-010 has 4 frames).
              '--u6-petal-sheet': `-${size * sheet.frames}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
