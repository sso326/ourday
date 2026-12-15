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
}

export function PhotoViewer({ photo, onClose }: PhotoViewerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
  }, []);
  return (
    <div
      className="u5-viewer"
      role="dialog"
      aria-label={COPY.photoAlt(photo.nickname)}
      data-testid="photo-viewer"
    >
      <img className="u5-viewer-image" src={photo.url} alt={COPY.photoAlt(photo.nickname)} />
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
