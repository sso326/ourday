/**
 * G11 photo sheet (C4 sheet `photos`, functional-spec W1, W2): approved photos in a
 * 3-column grid, latest approval first; "아직 정원에 걸린 사진이 없어요" when empty;
 * "확인을 기다리는 사진 n장" when the guest has pending photos (their pictures are
 * never shown, AC5.2.1); then the upload part, or "지금은 사진을 받지 않습니다"
 * while uploads are paused (BR7.2). A first read that fails shows "다시 시도".
 * In Memory Garden the sheet is read only: the collection, without the upload part or the
 * paused line (U7 BR2.3, [Q3] A).
 */
import { useEffect, useSyncExternalStore } from 'react';
import type { SheetProps } from '@contracts/guest-app-slots';
import { COPY } from './copy';
import type { PhotoSheetStore } from './photo-sheet-store';
import { PhotoGrid } from './PhotoGrid';
import { PhotoViewer } from './PhotoViewer';
import { UploadPanel } from './UploadPanel';
import type { StatusIcons } from './UploadStatus';

export interface PhotoSheetProps extends SheetProps {
  readonly store: PhotoSheetStore;
  readonly icons: StatusIcons;
  readonly emptyArt?: string;
}

export function PhotoSheet({ store, icons, gardenState, params, emptyArt }: PhotoSheetProps) {
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState);
  const collectionOnly = params?.collectionOnly === true;
  const readOnly = gardenState.mode === 'memory' || collectionOnly;
  const albumView = params?.albumView === true;
  const uploadsOpen = gardenState.photoUploadsOpen && !readOnly;

  useEffect(() => {
    store.open(uploadsOpen);
    return () => store.close();
    // Opening and closing follow the sheet's life only; switch changes go to
    // setUploadsOpen in the effect below, so uploadsOpen is left out here on purpose.
  }, [store]);
  useEffect(() => {
    store.setUploadsOpen(uploadsOpen);
  }, [store, uploadsOpen]);

  const viewing =
    state.viewing === null ? undefined : state.photos.find((p) => p.photoId === state.viewing);

  return (
    <div className="u5-sheet" data-testid="photo-sheet">
      {readOnly ? null : (
        <UploadPanel
          state={state.panel}
          icons={icons}
          onConsent={(given) => store.consent(given)}
          onPick={(file) => void store.pick(file)}
          onRetry={() => void store.retry()}
        />
      )}
      <header className="u5-album-heading">
        <h3>{readOnly || albumView ? '우리의 추억 앨범' : '하객 사진 모아보기'}</h3>
        {state.loadState === 'ready' && <span>{state.photos.length}장</span>}
      </header>
      {state.loadState === 'failed' ? (
        <div className="u5-load-failed">
          {icons.error ? (
            <img className="u5-status-icon" src={icons.error} alt="" width={20} height={20} />
          ) : null}
          <span>{COPY.loadFailed}</span>
          <button
            type="button"
            className="od-pill-button"
            data-testid="photos-reload"
            onClick={() => void store.load()}
          >
            {COPY.retry}
          </button>
        </div>
      ) : state.loadState === 'ready' && state.photos.length === 0 ? (
        <div className="u5-empty" data-testid="photos-empty">
          {emptyArt && <img src={emptyArt} width={96} height={96} alt="" className="od-pixel" />}
          <p>{COPY.emptyCollection}</p>
        </div>
      ) : (
        <PhotoGrid photos={state.photos} onOpen={(id) => store.view(id)} />
      )}
      {state.myPendingCount > 0 ? (
        <p className="u5-pending" data-testid="photos-pending">
          {COPY.myPending(state.myPendingCount)}
        </p>
      ) : null}
      {viewing ? (
        <PhotoViewer
          photo={viewing}
          onClose={() => store.view(null)}
          index={state.photos.findIndex((p) => p.photoId === viewing.photoId)}
          total={state.photos.length}
          onNavigate={(index) => {
            const next = state.photos[index];
            if (next) store.view(next.photoId);
          }}
        />
      ) : null}
    </div>
  );
}
