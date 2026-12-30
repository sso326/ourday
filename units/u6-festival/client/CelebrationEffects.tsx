import { useEffect, useRef, useState } from 'react';

export function Hearts({ pulse = 0 }: { pulse?: number }) {
  const previous = useRef(pulse);
  const [bursts, set] = useState<number[]>([]);
  useEffect(() => {
    const count = Math.min(2, Math.max(0, pulse - previous.current));
    previous.current = pulse;
    if (count)
      set((old) => old.concat(Array.from({ length: count }, (_, i) => pulse - i)).slice(-4));
  }, [pulse]);
  return (
    <div className="u6-hearts" aria-hidden="true">
      {bursts.map((id) => (
        <span
          key={id}
          style={{
            left: (id % 2 ? 6 + (id % 7) : 94 - (id % 7)) + '%',
            animationDuration: 2.6 + (id % 3) * 0.25 + 's',
          }}
          onAnimationEnd={() => set((old) => old.filter((n) => n !== id))}
        >
          <svg viewBox="0 0 15 13" aria-hidden="true" shapeRendering="crispEdges">
            <path fill="#b86677" d="M2 0h4v1h1v1h1V1h1V0h4v1h1v1h1v4h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v1H7v-1H6v-1H5v-1H4V9H3V8H2V7H1V6H0V2h1V1h1Z"/>
            <path fill="currentColor" d="M2 1h4v1h1v1h1V2h1V1h4v1h1v4h-1v1h-1v1h-1v1h-1v1H9v1H8v1H7v-1H6v-1H5V9H4V8H3V7H2V6H1V2h1Z"/>
            <path fill="#fff6dd" d="M3 2h2v1H3v2H2V3h1Z"/>
          </svg>
        </span>
      ))}
    </div>
  );
}

export function Finale() {
  return (
    <div className="u6-finale" aria-hidden="true">
      {Array.from({ length: 56 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37) % 100) + '%',
            animationDelay: (i % 13) * 0.13 + 's',
            animationDuration: 2.6 + (i % 5) * 0.4 + 's',
          }}
        />
      ))}
    </div>
  );
}
