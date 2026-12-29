/**
 * Registers the album sheet only. Guests reach it from the album stand in the
 * memory walk; the wedding garden has no photos dock button.
 */
import { createElement } from 'react';
import { ok, type Result } from '@contracts/common';
import type { GuestAppSlots, SheetProps } from '@contracts/guest-app-slots';
import { COPY } from './copy';
import { createPhotoPrep, type PhotoPrep } from './image-prep';
import { PhotoSheet } from './PhotoSheet';
import { createPhotoSheetStore, type PhotoSheetStore, type Timers } from './photo-sheet-store';
import { createPhotosApi, type PhotosApi } from './photos-api';
import type { StatusIcons } from './UploadStatus';
import './photos.css';

export const SHEET_ID = 'photos';
/** UI-001 is a folder of status icons (assets/ui/icons/). */
export const STATUS_ICON_ASSET = 'UI-001';

export interface RegisterU5GuestPiecesOptions {
  /** The guest API; tests pass a fake. */
  readonly api?: PhotosApi;
  /** The browser picture step; tests pass a fake (jsdom cannot decode pictures). */
  readonly prep?: PhotoPrep;
  readonly timers?: Timers;
}

export interface U5GuestPieces {
  readonly store: PhotoSheetStore;
}

export function registerU5GuestPieces(
  slots: GuestAppSlots,
  options: RegisterU5GuestPiecesOptions = {},
): Result<U5GuestPieces> {
  const icons: StatusIcons = {
    success: slots.assetUrl(STATUS_ICON_ASSET, 'status-success.svg'),
    warning: slots.assetUrl(STATUS_ICON_ASSET, 'status-warning.svg'),
    error: slots.assetUrl(STATUS_ICON_ASSET, 'status-error.svg'),
    restart: slots.assetUrl(STATUS_ICON_ASSET, 'restart.svg'),
  };
  const emptyArt = slots.assetUrl('UI-004');
  const coverArt = slots.assetUrl('MEM-003');
  const cameraIcon = slots.assetUrl('UI-003', 'icon-photo.png');
  let closeSheet: (() => void) | null = null;
  const store = createPhotoSheetStore({
    api: options.api ?? createPhotosApi(),
    prep: options.prep ?? createPhotoPrep(),
    ...(options.timers ? { timers: options.timers } : {}),
    onModeClosed: () => closeSheet?.(),
  });

  function PhotoSheetPiece(props: SheetProps) {
    closeSheet = props.close;
    return createElement(PhotoSheet, { ...props, store, icons, ...(emptyArt ? { emptyArt } : {}), ...(coverArt ? { coverArt } : {}), ...(cameraIcon ? { cameraIcon } : {}) });
  }

  const registered = slots.registerSheet({ id: SHEET_ID, title: COPY.sheetTitle, component: PhotoSheetPiece });
  if (!registered.ok) return { ok: false, error: registered.error };
  return ok({ store });
}
