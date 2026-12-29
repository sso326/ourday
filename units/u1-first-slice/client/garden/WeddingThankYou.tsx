import { useEffect, useState } from 'react';

/** One gentle, non-blocking closing note per actual Festival end per guest/tab. */
export function WeddingThankYou({ guestId, endedAt }: { guestId: string; endedAt: string }) {
  const key = `ourday:festival-thanks:${guestId}:${endedAt}`;
  const [visible, setVisible] = useState(() => {
    try {
      return sessionStorage.getItem(key) !== 'seen';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    if (!visible) return;
    try {
      sessionStorage.setItem(key, 'seen');
    } catch {
      /* no storage */
    }
    const timer = setTimeout(() => setVisible(false), 9_000);
    return () => clearTimeout(timer);
  }, [key, visible]);
  if (!visible) return null;
  return (
    <aside className="od-wedding-thanks" aria-label="결혼식 감사 인사" data-testid="wedding-thanks">
      <span aria-hidden="true" className="od-wedding-thanks-flower">
        ✿
      </span>
      <div role="status">
        <strong>함께해 주셔서 고마워요</strong>
        <p>여러분 덕분에 우리의 하루가 더 아름다웠어요.</p>
      </div>
      <button type="button" aria-label="감사 인사 닫기" onClick={() => setVisible(false)}>
        ×
      </button>
    </aside>
  );
}
