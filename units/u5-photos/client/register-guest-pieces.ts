/**
 * The one function apps/web calls to put U5 into the guest app (C4 slots only). It
 * registers:
 * - the dock button `photos` "사진" with no icon (no photo icon is approved yet;
 *   functional design [Q4] C), shown in every mode, also while uploads are paused; in
 *   Memory Garden it reads "사진 보기" (C4 labelWhen, U7 BR2.2);
 * - the sheet `photos` (G11), without its upload part in Memory Garden (U7 BR2.3).
 * The only pictures it uses are UI-001 status icons (approved), through assetUrl.
 * A duplicate id stops at the first refusal, so the first set stays whole.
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

export const DOCK_BUTTON_ID = 'photos';
export const SHEET_ID = 'photos';
/** After U4's flower button (40). */
export const DOCK_BUTTON_ORDER = 50;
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
  let closeSheet: (() => void) | null = null;
  const store = createPhotoSheetStore({
    api: options.api ?? createPhotosApi(),
    prep: options.prep ?? createPhotoPrep(),
    ...(options.timers ? { timers: options.timers } : {}),
    onModeClosed: () => closeSheet?.(),
  });

  function PhotoSheetPiece(props: SheetProps) {
    closeSheet = props.close;
    return createElement(PhotoSheet, { ...props, store, icons, ...(emptyArt ? { emptyArt } : {}) });
  }

  const steps: Array<() => Result<void>> = [
    () =>
      slots.registerActionDockButton({
        id: DOCK_BUTTON_ID,
        order: DOCK_BUTTON_ORDER,
        label: COPY.dockLabel,
        labelWhen: (gardenState) =>
          gardenState.mode === 'memory' || !gardenState.photoUploadsOpen ? COPY.dockLabelMemory : COPY.dockLabel,
        opensSheet: SHEET_ID,
        rooms: ['garden'],
        visibleWhen: () => true,
      }),
    () => slots.registerSheet({ id: SHEET_ID, title: COPY.sheetTitle, component: PhotoSheetPiece }),
  ];
  for (const step of steps) {
    const registered = step();
    if (!registered.ok) return { ok: false, error: registered.error };
  }
  return ok({ store });
}
