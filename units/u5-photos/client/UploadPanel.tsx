/**
 * The upload part of the photo sheet (G11, frontend-components ConsentCheck,
 * PhotoPicker): the limits line, the consent check (one photo at a time, BR2.1), the
 * "사진 고르기" button (pressable only after consent and while nothing is in flight),
 * a hidden file input with accept="image/*", and the status line. While uploads are
 * paused it shows "지금은 사진을 받지 않습니다" instead (BR7.2).
 */
import { useEffect, useRef, useState } from 'react';
import { canPick, type UploadPanelState } from '../domain/upload-panel';
import { COPY } from './copy';
import { UploadStatus, type StatusIcons } from './UploadStatus';

export interface UploadPanelProps {
  readonly state: UploadPanelState;
  readonly icons: StatusIcons;
  readonly preview: Blob | null;
  onSubmit(): void;
  onDiscard(): void;
  onConsent(given: boolean): void;
  onPick(file: File): void;
  onRetry(): void;
}

export function UploadPanel({ state, icons, preview, onConsent, onPick, onSubmit, onDiscard, onRetry }: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!preview || typeof URL.createObjectURL !== 'function') { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(preview);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [preview]);
  if (state.kind === 'closed') {
    return (
      <section className="u5-upload" aria-label={COPY.uploadTitle}>
        <p className="u5-closed" data-testid="uploads-closed">
          {icons.warning ? (
            <img className="u5-status-icon" src={icons.warning} alt="" width={20} height={20} />
          ) : null}
          {COPY.uploadsClosed}
        </p>
      </section>
    );
  }
  const consented = state.kind !== 'ready' && state.kind !== 'done';
  const busy = state.kind === 'uploading';
  const confirming = state.kind === 'preview';
  return (
    <section className="u5-upload" aria-label={COPY.uploadTitle}>
      <h3 className="u5-upload-title">{COPY.uploadTitle}</h3>
      <p className="u5-muted">{COPY.uploadLimits}</p>
      <label className="u5-consent">
        <input
          type="checkbox"
          data-testid="upload-consent"
          checked={consented}
          disabled={busy || state.kind === 'failed' || state.kind === 'done'}
          onChange={(event) => onConsent(event.currentTarget.checked)}
        />
        <span>
          {COPY.consent}
          <span className="u5-muted u5-consent-hint">{COPY.consentHint}</span>
        </span>
      </label>
      {state.kind === 'ready' ? <p className="u5-muted">{COPY.consentNeeded}</p> : null}
      <button
        type="button"
        className={confirming ? "od-secondary-button u5-pick" : "od-primary-button u5-pick"}
        data-testid="upload-pick"
        disabled={!canPick(state)}
        onClick={() => inputRef.current?.click()}
      >
        {confirming ? '다른 사진 고르기' : COPY.pick}
      </button>
      <input
        ref={inputRef}
        className="u5-file-input"
        type="file"
        accept="image/*"
        data-testid="upload-file"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) onPick(file);
        }}
      />
      {confirming && (
        <div className="u5-upload-preview" data-testid="upload-preview">
          {previewUrl && <img src={previewUrl} alt="올릴 사진 미리보기" />}
          <p>이 사진을 정원에 올릴까요? 아직 전송하지 않았어요.</p>
          <div className="u5-confirm-upload-actions">
            <button type="button" className="od-secondary-button" onClick={onDiscard}>선택 취소</button>
            <button type="button" className="od-primary-button" data-testid="upload-submit" onClick={onSubmit}>사진 올리기</button>
          </div>
        </div>
      )}
      {busy && (state.phase === 'preparing'
        ? <button type="button" className="od-link-button" onClick={onDiscard}>준비 취소</button>
        : <p className="u5-muted">전송을 시작했어요. 창을 닫아도 업로드는 계속돼요.</p>)}
      {state.kind === 'failed' && <button type="button" className="od-link-button" onClick={onDiscard}>취소하고 새 사진 고르기</button>}
      <UploadStatus state={state} icons={icons} onRetry={onRetry} />
    </section>
  );
}
