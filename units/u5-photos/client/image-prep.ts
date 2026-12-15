/**
 * Preparing a picked photo in the browser (BR2.2, BR3.1, BR3.2):
 * 1. the original check: 10 MB or less, JPG, PNG or HEIC (by name and type);
 * 2. read it as a picture with the rotation mark applied, shrink it to a long edge of
 *    1600 px and turn it into a JPEG. An iPhone HEIC the browser can read becomes a
 *    JPEG here; one it cannot read is UNREADABLE and is not sent.
 * The server makes its own display image from what arrives, so this step only keeps
 * the upload small and turns HEIC into something the server takes.
 */
import { err, ok, type Result } from '@contracts/common';
import { checkPicked, type OriginalCheck } from '../domain/photo-format';
import { DISPLAY_LONG_EDGE } from '../domain/photo-limits';
import { fitInside } from '../domain/resize';

export interface PreparedPhoto {
  readonly blob: Blob;
}

export interface PhotoPrep {
  check(file: File): OriginalCheck;
  /** Errors: UNREADABLE (the browser cannot read this picture). */
  prepare(file: File): Promise<Result<PreparedPhoto>>;
}

export const checkOriginal = (file: File): OriginalCheck => checkPicked(file);

const JPEG_QUALITY = 0.86;

interface Decoded {
  readonly source: CanvasImageSource;
  readonly width: number;
  readonly height: number;
  release(): void;
}

/** createImageBitmap with the rotation mark applied, or an <img> where it is missing. */
async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      release: () => bitmap.close(),
    };
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      release: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function toJpeg(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
}

export function createPhotoPrep(): PhotoPrep {
  return {
    check: checkOriginal,
    async prepare(file) {
      let decoded: Decoded | null = null;
      try {
        decoded = await decode(file);
        const size = fitInside(decoded, DISPLAY_LONG_EDGE);
        if (size.width === 0) return err('UNREADABLE', 'empty picture');
        const canvas = document.createElement('canvas');
        canvas.width = size.width;
        canvas.height = size.height;
        const context = canvas.getContext('2d');
        if (!context) return err('UNREADABLE', 'no canvas');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, size.width, size.height);
        context.drawImage(decoded.source, 0, 0, size.width, size.height);
        const blob = await toJpeg(canvas);
        return blob ? ok({ blob }) : err('UNREADABLE', 'could not encode');
      } catch {
        // The browser could not read the picture (often a HEIC outside Safari).
        return err('UNREADABLE', 'the browser could not read this picture');
      } finally {
        decoded?.release();
      }
    },
  };
}
