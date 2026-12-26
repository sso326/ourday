/**
 * One approved photo shown large (G11 크게 보기), from its display image (BR5.2).
 * Closing returns to the grid. The nickname goes in as text only.
 */
import { useEffect, useRef } from 'react';
import { COPY } from './copy';
import type { GuestPhoto } from './photos-api';

export interface PhotoViewerProps {
  readonly photo: GuestPhoto;
  onClose(): void;
  readonly index?: number;
  readonly total?: number;
  onNavigate?(index: number): void;
}

export function PhotoViewer({
  photo,
  onClose,
  index = 0,
  total = 1,
  onNavigate,
}: PhotoViewerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
  }, []);
  return (
    <div
      className="u5-viewer"
      role="dialog"
      aria-modal="true"
      aria-label={COPY.photoAlt(photo.nickname)}
      data-testid="photo-viewer"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
        if (event.key === 'ArrowLeft' && index > 0) onNavigate?.(index - 1);
        if (event.key === 'ArrowRight' && index < total - 1) onNavigate?.(index + 1);
      }}
    >
      <img className="u5-viewer-image" src={photo.url} alt={COPY.photoAlt(photo.nickname)} />
      {total > 1 && (
        <nav className="u5-viewer-navigation" aria-label="앨범 사진 이동">
          <button
            type="button"
            className="od-pill-button"
            disabled={index === 0}
            onClick={() => onNavigate?.(index - 1)}
          >
            이전
          </button>
          <span>
            {index + 1} / {total}
          </span>
          <button
            type="button"
            className="od-pill-button"
            disabled={index === total - 1}
            onClick={() => onNavigate?.(index + 1)}
          >
            다음
          </button>
        </nav>
      )}
      <div className="u5-viewer-bar">
        <span className="u5-viewer-name">{COPY.byNickname(photo.nickname)}</span>
        <button
          ref={closeRef}
          type="button"
          className="od-pill-button"
          data-testid="photo-viewer-close"
          onClick={onClose}
        >
          {COPY.viewerClose}
        </button>
      </div>
    </div>
  );
}
