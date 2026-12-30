import { useEffect, useRef, useState } from 'react';

export function Hearts({ pulse = 0 }: { pulse?: number }) {
  const previous = useRef(pulse);
  const [bursts, set] = useState<number[]>([]);
  useEffect(() => {
    const count = Math.min(8, Math.max(0, pulse - previous.current));
    previous.current = pulse;
    if (count)
      set((old) => old.concat(Array.from({ length: count }, (_, i) => pulse - i)).slice(-18));
  }, [pulse]);
  return (
    <div className="u6-hearts" aria-hidden="true">
      {bursts.map((id) => (
        <span
          key={id}
          style={{
            left: 8 + ((id * 31) % 82) + '%',
            animationDuration: 1.8 + (id % 5) * 0.2 + 's',
          }}
          onAnimationEnd={() => set((old) => old.filter((n) => n !== id))}
        >
          ♥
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
