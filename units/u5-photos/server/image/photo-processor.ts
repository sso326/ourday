/**
 * Server-side image processing with sharp (BR3.1 to BR3.4, infrastructure-specification
 * "이미지 처리"). From the received JPEG or PNG bytes it makes:
 * - the display image: rotation mark applied, long edge 1600 px or less (never
 *   enlarged), JPEG, no photo information (EXIF, GPS, ICC comments) kept;
 * - the thumbnail: the same picture at a long edge of 400 px.
 * sharp drops all metadata unless asked to keep it, so nothing extra is needed for
 * BR3.3; the tests check the output anyway.
 *
 * sharp runs with one worker thread and no cache (the machine is shared with the
 * garden's realtime work, BR2.7), and refuses inputs above 10 million pixels before
 * decoding them. A picture sharp cannot read, or one above the pixel limit, is
 * INVALID_FORMAT.
 */
import sharp from 'sharp';
import { err, ok, type Result } from '@contracts/common';
import { DISPLAY_LONG_EDGE, MAX_INPUT_PIXELS, THUMB_LONG_EDGE } from '../../domain/photo-limits';

let configured = false;

/** One processing thread, no cache. Called once when U5 is built. */
export function configureSharp(): void {
  if (configured) return;
  sharp.concurrency(1);
  sharp.cache(false);
  configured = true;
}

export interface ProcessedPhoto {
  readonly display: Uint8Array;
  readonly thumb: Uint8Array;
  readonly width: number;
  readonly height: number;
}

export interface PhotoProcessor {
  process(bytes: Uint8Array): Promise<Result<ProcessedPhoto>>;
}

const JPEG_QUALITY = 82;

export function createPhotoProcessor(): PhotoProcessor {
  configureSharp();
  return {
    async process(bytes) {
      try {
        const display = await sharp(bytes, {
          limitInputPixels: MAX_INPUT_PIXELS,
          autoOrient: true,
          failOn: 'error',
        })
          // PNG transparency becomes white instead of black in the JPEG.
          .flatten({ background: '#ffffff' })
          .resize({
            width: DISPLAY_LONG_EDGE,
            height: DISPLAY_LONG_EDGE,
            fit: 'inside',
            withoutEnlargement: true,
          })
          .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
          .toBuffer({ resolveWithObject: true });
        const thumb = await sharp(display.data)
          .resize({
            width: THUMB_LONG_EDGE,
            height: THUMB_LONG_EDGE,
            fit: 'inside',
            withoutEnlargement: true,
          })
          .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
          .toBuffer();
        return ok({
          display: new Uint8Array(display.data),
          thumb: new Uint8Array(thumb),
          width: display.info.width,
          height: display.info.height,
        });
      } catch {
        // sharp's message may describe the input; the caller logs the refusal by code.
        return err('INVALID_FORMAT', 'the picture could not be read', false);
      }
    },
  };
}
