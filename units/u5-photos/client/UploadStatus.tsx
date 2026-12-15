/**
 * What the upload part says about the last try (frontend-components UploadStatus):
 * preparing, progress, done, failed with "다시 시도", and the notices of a refusal.
 * Status lines sit in a live region so screen readers read them. Icons are UI-001
 * status pictures only; with UI-001 not approved the text stands alone.
 */
import type { ReactNode } from 'react';
import type { UploadNotice, UploadPanelState } from '../domain/upload-panel';
import { COPY } from './copy';

export interface StatusIcons {
  readonly success?: string | undefined;
  readonly warning?: string | undefined;
  readonly error?: string | undefined;
  readonly restart?: string | undefined;
}

const NOTICE_TEXT: Readonly<Record<UploadNotice, string>> = {
  TOO_LARGE: COPY.tooLarge,
  INVALID_FORMAT: COPY.invalidFormat,
  UNREADABLE: COPY.unreadable,
  RATE_LIMITED: COPY.rateLimited,
  REFUSED: COPY.failed,
};

function Icon({ src }: { readonly src: string | undefined }) {
  if (!src) return null;
  return <img className="u5-status-icon" src={src} alt="" width={20} height={20} />;
}

export interface UploadStatusProps {
  readonly state: UploadPanelState;
  readonly icons: StatusIcons;
  onRetry(): void;
}

export function UploadStatus({ state, icons, onRetry }: UploadStatusProps) {
  let content: ReactNode = null;
  if (state.kind === 'uploading') {
    content =
      state.phase === 'preparing' ? (
        <p className="u5-status-line">{COPY.preparing}</p>
      ) : (
        <div className="u5-progress-row">
          <progress
            className="u5-progress"
            max={100}
            value={state.progress}
            data-testid="upload-progress"
            aria-label={COPY.uploadTitle}
          />
          <span className="u5-progress-text">{COPY.progress(state.progress)}</span>
        </div>
      );
  } else if (state.kind === 'done') {
    content = (
      <p className="u5-status-line" data-testid="upload-done">
        <Icon src={icons.success} />
        {COPY.done}
      </p>
    );
  } else if (state.kind === 'failed') {
    content = (
      <div className="u5-status-line u5-status-error">
        <Icon src={icons.error} />
        <span>{COPY.failed}</span>
        <button
          type="button"
          className="od-pill-button"
          data-testid="upload-retry"
          onClick={onRetry}
        >
          <Icon src={icons.restart} />
          {COPY.retry}
        </button>
      </div>
    );
  } else if (state.kind === 'consented' && state.notice !== null) {
    content = (
      <p className="u5-status-line u5-status-warning" data-testid="upload-notice">
        <Icon src={state.notice === 'REFUSED' ? icons.error : icons.warning} />
        {NOTICE_TEXT[state.notice]}
      </p>
    );
  }
  return (
    <div className="u5-status" role="status" aria-live="polite">
      {content}
    </div>
  );
}
