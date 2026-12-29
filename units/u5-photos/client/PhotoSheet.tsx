/**
 * G11 photo sheet (C4 sheet `photos`, functional-spec W1, W2): approved photos in a
 * 3-column grid, latest approval first; "아직 정원에 걸린 사진이 없어요" when empty;
 * "확인을 기다리는 사진 n장" when the guest has pending photos (their pictures are
 * never shown, AC5.2.1); then the upload part, or "지금은 사진을 받지 않습니다"
 * while uploads are paused (BR7.2). A first read that fails shows "다시 시도".
 * In Memory Garden the sheet is read only: the collection, without the upload part or the
 * paused line (U7 BR2.3, [Q3] A).
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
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
  readonly coverArt?: string;
  readonly cameraIcon?: string;
}

export function PhotoSheet({ store, icons, gardenState, params, emptyArt, coverArt, cameraIcon }: PhotoSheetProps) {
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState);
  const collectionOnly = params?.collectionOnly === true;
  // The upload entry belongs to the album in the memory walk only.
  const readOnly = gardenState.mode === 'memory' || collectionOnly || params?.albumView !== true;
  const uploadsOpen = gardenState.photoUploadsOpen && !readOnly;
  const [adding, setAdding] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const photoOpener = useRef<HTMLButtonElement | null>(null);
  const uploadActive = state.panel.kind === 'uploading' || state.panel.kind === 'preview' || state.panel.kind === 'failed';
  const showUpload = !readOnly && (adding || uploadActive);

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
      <div className="u5-sheet-content" inert={Boolean(viewing)} aria-hidden={viewing ? true : undefined}>
      <header className={`u5-album-heading${coverArt ? ' u5-album-heading-covered' : ''}`}>
        {coverArt && <img className="u5-album-cover od-pixel" src={coverArt} width={112} height={84} alt="" />}
        <div className="u5-album-summary">
          <h3>하객 사진</h3>
          {state.loadState === 'ready' && <span>{state.photos.length}장</span>}
        </div>
        {uploadsOpen && !showUpload && <button type="button" className="od-secondary-button u5-album-add" data-testid="album-add" onClick={() => { setAdding(true); requestAnimationFrame(() => panelRef.current?.querySelector<HTMLInputElement>('input[type=checkbox]')?.focus({ preventScroll: true })); }}>{cameraIcon && <img src={cameraIcon} width={24} height={24} alt="" className="od-pixel" />}사진 추가</button>}
      </header>
      {showUpload && (
        <div ref={panelRef}>
          <UploadPanel state={state.panel} preview={state.preview} icons={icons}
            onConsent={(given) => store.consent(given)} onPick={(file) => void store.pick(file)}
            onSubmit={() => void store.submit()} onDiscard={() => store.discard()} onRetry={() => void store.retry()} />
        </div>
      )}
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
        <PhotoGrid photos={state.photos} onOpen={(id, opener) => { photoOpener.current = opener; store.view(id); }} />
      )}
      {state.myPendingCount > 0 ? (
        <p className="u5-pending" data-testid="photos-pending">
          {COPY.myPending(state.myPendingCount)}
        </p>
      ) : null}
      {state.mySubmissions.length > 0 && (
        <section className="u5-own-submissions" aria-label="내가 올린 사진 상태">
          <h3>내가 올린 사진</h3>
          <ul>{state.mySubmissions.map((item, index) => (
            <li key={`${item.uploadedAt}:${index}`}>
              <time dateTime={item.uploadedAt}>{new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }).format(new Date(item.uploadedAt))}</time>
              <span data-status={item.status}>{item.status === 'pending' ? '확인 중' : item.status === 'approved' ? '앨범에 게시됨' : '게시되지 않음'}</span>
            </li>
          ))}</ul>
        </section>
      )}
      {!readOnly && !gardenState.photoUploadsOpen && !showUpload && <p className="u5-muted" data-testid="uploads-closed">{COPY.uploadsClosed}</p>}
      </div>
      {viewing ? (
        <PhotoViewer
          photo={viewing}
          onClose={() => { store.view(null); requestAnimationFrame(() => { if (photoOpener.current?.isConnected) photoOpener.current.focus(); }); }}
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
