import { useEffect, useRef, useState } from 'react';
import type { VisibleFlower } from '@contracts/garden-records-read';
import { useFlowerState, type FlowerStore } from './flower-store';

export interface BrowseContext {
  readonly query: string;
  readonly onlyMessages: boolean;
  readonly scrollTop: number;
  readonly flowerId: string;
}

export function FlowerBrowseSheet({
  store,
  onOpen,
  messagesOnly = false,
  resume,
}: {
  store: FlowerStore;
  onOpen: (flower: VisibleFlower, context: BrowseContext) => void;
  messagesOnly?: boolean;
  resume?: BrowseContext | undefined;
}) {
  const state = useFlowerState(store);
  const [query, setQuery] = useState(resume?.query ?? '');
  const [onlyMessages, setOnlyMessages] = useState(resume?.onlyMessages ?? messagesOnly);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!resume) return;
    const frame = requestAnimationFrame(() => {
      const sheet = root.current?.closest<HTMLElement>('.od-sheet');
      const button = [...(root.current?.querySelectorAll<HTMLButtonElement>('[data-flower-id]') ?? [])].find(el => el.dataset.flowerId === resume.flowerId);
      button?.focus({ preventScroll: true });
      if (sheet) sheet.scrollTop = resume.scrollTop;
    });
    return () => cancelAnimationFrame(frame);
  }, [resume]);
  const flowers = [...state.flowers.values()].sort((a, b) =>
    b.plantedAt.localeCompare(a.plantedAt),
  );
  const term = query.trim().toLocaleLowerCase('ko');
  const visible = flowers.filter(
    (f) =>
      (!onlyMessages || f.message !== null) &&
      (!term ||
        f.nickname.toLocaleLowerCase('ko').includes(term) ||
        f.message?.text.toLocaleLowerCase('ko').includes(term)),
  );
  return (
    <div className="u4-browse" ref={root}>
      <p className="u4-browse-count">
        꽃 {flowers.length}송이 · 축하 메시지 {flowers.filter((f) => f.message !== null).length}개
      </p>
      <input
        type="search"
        placeholder="이름이나 축하 메시지 검색"
        aria-label="꽃과 메시지 검색"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <label>
        <input
          type="checkbox"
          checked={onlyMessages}
          onChange={(e) => setOnlyMessages(e.target.checked)}
        />{' '}
        메시지가 있는 꽃만 보기
      </label>
      {state.loadState === 'loading' && <p role="status">꽃을 불러오고 있어요.</p>}
      {state.loadState === 'failed' && (
        <button type="button" className="od-pill-button" onClick={() => void store.load()}>
          다시 불러오기
        </button>
      )}
      {state.loadState === 'ready' && visible.length === 0 && (
        <p>{flowers.length ? '검색 결과가 없어요.' : '아직 심어진 꽃이 없어요.'}</p>
      )}
      <ul>
        {visible.map((f) => (
          <li key={f.flowerId}>
            <button type="button" className="u4-browse-item" data-flower-id={f.flowerId} onClick={() => onOpen(f, { query, onlyMessages, scrollTop: root.current?.closest<HTMLElement>('.od-sheet')?.scrollTop ?? 0, flowerId: f.flowerId })}>
              <strong>
                🌷 {f.nickname}님의 꽃{f.flowerId === state.myFlowerId ? ' (내 꽃)' : ''}
              </strong>
              <span>{f.message?.text ?? '메시지 없이 마음을 전했어요.'}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
