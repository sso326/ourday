/**
 * A4 photo review tab (C5 adminTab `photos`, functional-spec W3, W4; frontend-components
 * PhotosTab).
 * - UploadSwitch: "사진 받기: 받는 중" with "멈추기", or the "멈춤" chip with "다시 받기";
 *   the value lives in U3 (C2) and the button waits for the answer (BR4.5).
 * - StatusFilter: "대기 n", "승인 n", "거절 n"; the grid shows the chosen group only.
 *   Pending: oldest first; approved and rejected: latest review first (BR4.3).
 * - A tap opens the photo large with "승인"·"거절" (pending), "내리기" (approved) or
 *   "다시 승인" (rejected) (BR4.2). Success takes the photo out of the group, fixes the
 *   counts and moves to the next pending photo (Proposed).
 * - NOT_ADMIN / SESSION_EXPIRED reach the U3 shell through the C5 api client, which
 *   shows the login screen; this tab only stops. Other failures show "처리하지 못했어요.
 *   다시 눌러 주세요". STORAGE_UNAVAILABLE on reading shows "지금은 사진을 불러올 수 없어요".
 * - Reads again when opened and after each action; no automatic refresh (Proposed).
 * Admin rules: no pixel art (C5 BR5.5). C5 gives no asset URL, so the chip has no icon.
 */
import { useCallback, useEffect, useState } from 'react';
import type { AdminTabProps } from '@contracts/admin-console-slots';
import type { Result } from '@contracts/common';
import { COPY } from '../copy';
import {
  photoRequests,
  type AdminPhoto,
  type AdminPhotoList,
  type PhotoStatus,
  type ReviewTarget,
} from './photos-admin-api';

const SESSION_ENDED = new Set(['NOT_ADMIN', 'SESSION_EXPIRED']);
const sessionEnded = (result: Result<unknown>) =>
  !result.ok && SESSION_ENDED.has(result.error.code);
const storageOff = (result: Result<unknown>) =>
  !result.ok && result.error.code === 'STORAGE_UNAVAILABLE';

const timeFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function shortTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : timeFormat.format(date);
}

type ListState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'error'; readonly off: boolean }
  | { readonly kind: 'stopped' }
  | { readonly kind: 'ready'; readonly list: AdminPhotoList };

const STATUSES: readonly PhotoStatus[] = ['pending', 'approved', 'rejected'];

/** The buttons a photo in each group gets (BR4.2). */
const ACTIONS: Readonly<Record<PhotoStatus, ReadonlyArray<{ to: ReviewTarget; label: string }>>> = {
  pending: [
    { to: 'approved', label: COPY.admin.approve },
    { to: 'rejected', label: COPY.admin.reject },
  ],
  approved: [{ to: 'rejected', label: COPY.admin.takeDown }],
  rejected: [{ to: 'approved', label: COPY.admin.reapprove }],
};

export function PhotosTab({ api }: AdminTabProps) {
  const [status, setStatus] = useState<PhotoStatus>('pending');
  const [state, setState] = useState<ListState>({ kind: 'loading' });
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(false);

  const load = useCallback(
    async (which: PhotoStatus) => {
      const result = await photoRequests.list(api, which);
      if (result.ok) setState({ kind: 'ready', list: result.value });
      else if (sessionEnded(result)) setState({ kind: 'stopped' });
      else setState({ kind: 'error', off: storageOff(result) });
    },
    [api],
  );

  useEffect(() => {
    setState({ kind: 'loading' });
    void load(status);
  }, [load, status]);

  async function toggleUploads(next: boolean) {
    if (busy) return;
    setBusy(true);
    setFailure(false);
    const result = await photoRequests.setUploads(api, next);
    setBusy(false);
    if (sessionEnded(result)) return setState({ kind: 'stopped' });
    if (!result.ok) return setFailure(true);
    setState((current) =>
      current.kind === 'ready'
        ? { kind: 'ready', list: { ...current.list, uploadsOpen: result.value.photoUploadsOpen } }
        : current,
    );
  }

  async function review(photo: AdminPhoto, to: ReviewTarget) {
    if (busy || state.kind !== 'ready') return;
    setBusy(true);
    setFailure(false);
    const result = await photoRequests.review(api, photo.photoId, to);
    setBusy(false);
    if (sessionEnded(result)) return setState({ kind: 'stopped' });
    if (!result.ok) return setFailure(true);
    // Move on to the next photo of the same group (Proposed), then read again.
    const photos = state.list.photos;
    const at = photos.findIndex((p) => p.photoId === photo.photoId);
    const next = photos[at + 1] ?? photos[at - 1];
    setOpen(status === 'pending' && next ? next.photoId : null);
    await load(status);
  }

  if (state.kind === 'stopped') return null; // the shell shows the login screen

  let body;
  if (state.kind === 'loading') {
    // No loading copy in A4: the panel stays empty and busy until the list arrives.
    body = <div className="admin-muted" aria-busy="true" data-testid="photos-admin-loading" />;
  } else if (state.kind === 'error') {
    body = (
      <p className="admin-form-error" role="alert" data-testid="photos-admin-error">
        {state.off ? COPY.admin.storageOff : COPY.admin.loadFailed}{' '}
        <button
          type="button"
          className="admin-link-button"
          onClick={() => void load(status)}
          data-testid="photos-admin-reload"
        >
          {COPY.admin.reload}
        </button>
      </p>
    );
  } else {
    const { list } = state;
    const viewing = open === null ? undefined : list.photos.find((p) => p.photoId === open);
    body = (
      <>
        <div className="u5-admin-switch" data-testid="photos-admin-switch">
          {list.uploadsOpen ? (
            <span>{COPY.admin.uploadsOpen}</span>
          ) : (
            <span className="admin-chip admin-chip-warning" data-testid="photos-admin-paused">
              (!) {COPY.admin.uploadsPaused}
            </span>
          )}
          <button
            type="button"
            className="admin-button admin-button-quiet"
            disabled={busy}
            data-testid="photos-admin-toggle"
            onClick={() => void toggleUploads(!list.uploadsOpen)}
          >
            {list.uploadsOpen ? COPY.admin.pause : COPY.admin.resume}
          </button>
        </div>
        <div className="u5-admin-filter" role="group" aria-label={COPY.admin.tab}>
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              className="admin-button admin-button-quiet"
              aria-pressed={status === s}
              data-testid={`photos-admin-filter-${s}`}
              onClick={() => {
                setOpen(null);
                setStatus(s);
              }}
            >
              {COPY.admin.filterCount(COPY.admin.filter[s], list.counts[s])}
            </button>
          ))}
        </div>
        <div className="u5-admin-switch">
          <span className="admin-muted">승인된 사진 {list.counts.approved}장 · JPEG ZIP</span>
          {list.counts.approved > 0 ? (
            <a
              className="admin-button admin-button-quiet"
              href="/admin/api/photos/export.zip"
              download="ourday-approved-photos.zip"
              data-testid="photos-admin-export"
            >
              승인 사진 전체 다운로드
            </a>
          ) : (
            <button type="button" className="admin-button admin-button-quiet" disabled>
              승인 사진 전체 다운로드
            </button>
          )}
        </div>
        {list.photos.length === 0 ? (
          <p className="admin-muted" data-testid="photos-admin-empty">
            {status === 'pending' ? COPY.admin.emptyPending : COPY.admin.emptyOther}
          </p>
        ) : (
          <ul className="u5-admin-grid" data-testid="photos-admin-grid">
            {list.photos.map((photo) => (
              <li key={photo.photoId}>
                <button
                  type="button"
                  className="u5-admin-cell"
                  data-testid={`photos-admin-cell-${photo.photoId}`}
                  onClick={() => setOpen(photo.photoId)}
                >
                  <img src={photo.thumbUrl} alt="" loading="lazy" decoding="async" />
                  <span className="u5-admin-cell-name">{photo.nickname}</span>
                  <span className="u5-admin-cell-time admin-muted">
                    {COPY.admin.uploadedAt(shortTime(photo.uploadedAt))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {viewing ? (
          <div
            className="u5-admin-viewer"
            role="dialog"
            aria-label={viewing.nickname}
            data-testid="photos-admin-viewer"
          >
            <img src={viewing.url} alt="" />
            <p className="u5-admin-viewer-name">
              {viewing.nickname} · {COPY.admin.uploadedAt(shortTime(viewing.uploadedAt))}
            </p>
            <div className="u5-admin-actions">
              {ACTIONS[viewing.status].map((action) => (
                <button
                  key={action.to}
                  type="button"
                  className="admin-button"
                  disabled={busy}
                  data-testid={`photos-admin-${action.to === 'approved' ? 'approve' : 'reject'}`}
                  onClick={() => void review(viewing, action.to)}
                >
                  {action.label}
                </button>
              ))}
              <button
                type="button"
                className="admin-button admin-button-quiet"
                onClick={() => setOpen(null)}
              >
                {COPY.admin.close}
              </button>
            </div>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <div className="admin-tab-panel u5-admin" data-testid="photos-tab">
      {failure ? (
        <p className="admin-form-error" role="alert" data-testid="photos-admin-failure">
          {COPY.admin.failed}
        </p>
      ) : null}
      {body}
    </div>
  );
}
