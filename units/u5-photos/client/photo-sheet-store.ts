/**
 * State of the guest photo sheet (functional-spec W1, W2; frontend-components
 * PhotoSheet, UploadPanel, UploadStatus). One store per guest app, made when U5
 * registers its pieces; the sheet subscribes while it is open.
 *
 * - Reading: on open, then every 30 seconds while the sheet is open (BR5.5). Closing
 *   the sheet or hiding the app stops it; showing the app again reads once and goes on.
 *   A photo whose URL has not expired keeps its old entry, so the browser does not
 *   fetch the picture again.
 * - Uploading: the upload panel state machine (domain/upload-panel.ts). A failed send
 *   keeps the prepared picture and its uploadKey, so "다시 시도" sends the same upload
 *   (BR7.3). Success clears consent and the picked photo (BR2.1).
 */
import type { Result } from '@contracts/common';
import { SHEET_REFRESH_MS } from '../domain/photo-limits';
import {
  classifyUploadError,
  initialUploadPanel,
  nextUploadPanel,
  type UploadPanelEvent,
  type UploadPanelState,
} from '../domain/upload-panel';
import type { PhotoPrep } from './image-prep';
import { newUploadKey, type GuestPhoto, type OwnPhotoSubmission, type PhotosApi, type UploadAnswer } from './photos-api';

export type LoadState = 'idle' | 'loading' | 'ready' | 'failed';

export interface PhotoSheetState {
  readonly loadState: LoadState;
  readonly photos: readonly GuestPhoto[];
  readonly myPendingCount: number;
  readonly panel: UploadPanelState;
  readonly preview: Blob | null;
  readonly mySubmissions: readonly OwnPhotoSubmission[];
  /** The photo shown large, or null. */
  readonly viewing: string | null;
}

export interface PhotoSheetStore {
  getState(): PhotoSheetState;
  subscribe(listener: () => void): () => void;
  /** The sheet opened: read now and every 30 s until closed. */
  open(uploadsOpen: boolean): void;
  /** The sheet closed: stop reading, clear consent. */
  close(): void;
  setUploadsOpen(open: boolean): void;
  load(): Promise<void>;
  consent(given: boolean): void;
  pick(file: File): Promise<void>;
  submit(): Promise<void>;
  discard(): void;
  retry(): Promise<void>;
  view(photoId: string | null): void;
}

export interface Timers {
  setInterval(fn: () => void, ms: number): () => void;
  setTimeout(fn: () => void, ms: number): () => void;
}

const realTimers: Timers = {
  setInterval: (fn, ms) => {
    const id = setInterval(fn, ms);
    return () => clearInterval(id);
  },
  setTimeout: (fn, ms) => {
    const id = setTimeout(fn, ms);
    return () => clearTimeout(id);
  },
};

/** How long "올렸어요..." stays before the panel is ready for the next photo. */
export const DONE_SHOWN_MS = 4_000;

/** Keeps entries whose URL has not expired, so the same picture is not fetched again. */
function mergePhotos(
  previous: readonly GuestPhoto[],
  next: readonly GuestPhoto[],
  nowMs: number,
): GuestPhoto[] {
  const old = new Map(previous.map((p) => [p.photoId, p]));
  return next.map((photo) => {
    const kept = old.get(photo.photoId);
    if (kept && Date.parse(kept.urlExpiresAt) > nowMs && kept.nickname === photo.nickname)
      return kept;
    return photo;
  });
}

export function createPhotoSheetStore(deps: {
  readonly api: PhotosApi;
  readonly prep: PhotoPrep;
  readonly timers?: Timers;
  readonly now?: () => number;
  readonly makeUploadKey?: () => string;
  /** Called on MODE_CLOSED: Memory Garden began, the sheet closes. */
  readonly onModeClosed?: () => void;
  /** The document whose visibility pauses reading; null in tests without one. */
  readonly visibility?: Pick<
    Document,
    'visibilityState' | 'addEventListener' | 'removeEventListener'
  > | null;
}): PhotoSheetStore {
  const timers = deps.timers ?? realTimers;
  const now = deps.now ?? (() => Date.now());
  const makeUploadKey = deps.makeUploadKey ?? newUploadKey;
  const visibility =
    deps.visibility === undefined
      ? typeof document === 'undefined'
        ? null
        : document
      : deps.visibility;

  let state: PhotoSheetState = {
    loadState: 'idle',
    photos: [],
    myPendingCount: 0,
    panel: initialUploadPanel(false),
    preview: null,
    mySubmissions: [],
    viewing: null,
  };
  const listeners = new Set<() => void>();
  let isOpen = false;
  let stopPolling: (() => void) | null = null;
  let stopDone: (() => void) | null = null;
  /** The prepared picture of the upload in flight or failed, for "다시 시도". */
  let prepared: Blob | null = null;
  let readSeq = 0;
  let prepareSeq = 0;
  let sending = false;
  let writable = false;

  const set = (next: Partial<PhotoSheetState>) => {
    state = { ...state, ...next };
    for (const listener of [...listeners]) listener();
  };
  const dispatch = (event: UploadPanelEvent) => set({ panel: nextUploadPanel(state.panel, event) });
  function clearPreparation() {
    prepareSeq += 1;
    prepared = null;
    set({ preview: null });
  }
  function updateSwitch(open: boolean) {
    writable = open;
    if (sending) return; // A confirmed in-flight upload finishes; no new upload can start.
    if (!open) clearPreparation();
    dispatch({ type: 'switch', open });
  }

  async function load(): Promise<void> {
    const seq = (readSeq += 1);
    if (state.loadState !== 'ready') set({ loadState: 'loading' });
    const result = await deps.api.list();
    if (seq !== readSeq) return; // a newer read is on its way
    if (!result.ok) {
      // Keep what is shown; only a first read that fails shows the error.
      if (state.loadState !== 'ready') set({ loadState: 'failed' });
      return;
    }
    set({
      loadState: 'ready',
      photos: mergePhotos(state.photos, result.value.photos, now()),
      myPendingCount: result.value.myPendingCount,
      mySubmissions: result.value.mySubmissions ?? [],
    });
  }

  function startPolling() {
    stopPolling?.();
    stopPolling = timers.setInterval(() => void load(), SHEET_REFRESH_MS);
  }

  const onVisibility = () => {
    if (!isOpen || !visibility) return;
    if (visibility.visibilityState === 'hidden') {
      stopPolling?.();
      stopPolling = null;
    } else {
      void load();
      startPolling();
    }
  };

  async function send(uploadKey: string, blob: Blob): Promise<void> {
    if (sending || !writable) return;
    sending = true;
    dispatch({ type: 'sending' });
    const result: Result<UploadAnswer> = await deps.api.upload(
      { uploadKey, consent: true, file: blob, filename: 'photo.jpg' },
      (percent) => dispatch({ type: 'progress', percent }),
    );
    sending = false;
    if (result.ok) {
      clearPreparation();
      readSeq += 1; // Do not let an older listing overwrite the new receipt. 
      set({ myPendingCount: result.value.myPendingCount });
      dispatch({ type: 'answered', outcome: { kind: 'saved' } });
      stopDone?.();
      stopDone = timers.setTimeout(() => dispatch({ type: 'doneShown' }), DONE_SHOWN_MS);
      // Refresh own timestamps and moderation statuses from the authenticated collection.
      if (isOpen) void load();
      updateSwitch(writable);
      return;
    }
    const outcome = classifyUploadError(result.error.code, result.error.retryable);
    if (outcome.kind !== 'retry') clearPreparation();
    dispatch({ type: 'answered', outcome });
    if (outcome.kind === 'modeClosed') deps.onModeClosed?.();
    if (!writable) updateSwitch(false);
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    open(uploadsOpen) {
      if (isOpen) return;
      isOpen = true;
      updateSwitch(uploadsOpen);
      void load();
      startPolling();
      visibility?.addEventListener('visibilitychange', onVisibility);
    },
    close() {
      if (!isOpen) return;
      isOpen = false;
      stopPolling?.();
      stopPolling = null;
      visibility?.removeEventListener('visibilitychange', onVisibility);
      // An upload in flight finishes on its own; consent is cleared (BR2.1).
      if (!sending) {
        clearPreparation();
        dispatch({ type: 'sheetClosed' });
      }
      set({ viewing: null });
    },
    setUploadsOpen: updateSwitch,
    load,
    consent(given) {
      if (!given && !sending) clearPreparation();
      dispatch({ type: 'consent', given });
    },
    async pick(file) {
      if (!writable || sending || (state.panel.kind !== 'consented' && state.panel.kind !== 'preview')) return;
      clearPreparation();
      const seq = prepareSeq;
      const check = deps.prep.check(file);
      const uploadKey = makeUploadKey();
      dispatch({ type: 'picked', check, uploadKey });
      if (!check.ok) return;
      const ready = await deps.prep.prepare(file);
      // Closing, replacing, canceling or disabling uploads invalidates this local preparation.
      if (seq !== prepareSeq || !writable) return;
      if (!ready.ok) {
        dispatch({ type: 'unreadable' });
        return;
      }
      prepared = ready.value.blob;
      set({ preview: prepared });
      dispatch({ type: 'prepared' });
    },
    async submit() {
      if (state.panel.kind !== 'preview' || !prepared || !writable || sending) return;
      await send(state.panel.uploadKey, prepared);
    },
    discard() {
      if (sending) return;
      clearPreparation();
      dispatch({ type: 'discard' });
    },
    async retry() {
      const panel = state.panel;
      if (!writable || sending || panel.kind !== 'failed' || prepared === null) return;
      dispatch({ type: 'retry' });
      await send(panel.uploadKey, prepared);
    },
    view: (photoId) => set({ viewing: photoId }),
  };
}
