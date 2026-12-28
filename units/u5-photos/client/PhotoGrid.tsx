/**
 * Approved photos in a 3-column grid of thumbnails (G11, BR5.1). Thumbnails load
 * lazily; a tap opens the large view. Nicknames go in as text only.
 */
import { COPY } from './copy';
import type { GuestPhoto } from './photos-api';

export interface PhotoGridProps {
  readonly photos: readonly GuestPhoto[];
  onOpen(photoId: string, opener: HTMLButtonElement): void;
}

export function PhotoGrid({ photos, onOpen }: PhotoGridProps) {
  return (
    <ul className="u5-grid" data-testid="photo-grid">
      {photos.map((photo) => (
        <li key={photo.photoId} className="u5-grid-cell">
          <button
            type="button"
            className="u5-grid-button"
            data-testid="photo-thumb"
            onClick={(event) => onOpen(photo.photoId, event.currentTarget)}
          >
            <img
              className="u5-grid-image"
              src={photo.thumbUrl}
              alt={COPY.photoAlt(photo.nickname)}
              loading="lazy"
              decoding="async"
            />
            {photo.nickname && <span className="u5-grid-byline" aria-hidden="true">{photo.nickname}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}
