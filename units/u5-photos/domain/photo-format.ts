/**
 * Photo formats (BR2.2). The server judges a received file by its first bytes only,
 * never by the file name or the type the browser attached, and accepts JPEG and PNG.
 * The guest screen lets the guest pick JPG, PNG and HEIC (it converts HEIC itself
 * when the browser can read it) and judges the picked file by its name and type.
 */
import { MAX_FILE_BYTES } from './photo-limits';

export type DetectedFormat = 'jpeg' | 'png' | 'heic' | 'gif' | 'unknown';

/** ISO-BMFF brands of the HEIF/HEIC family (iPhone photos and friends). */
const HEIC_BRANDS = new Set([
  'heic',
  'heix',
  'hevc',
  'hevx',
  'heim',
  'heis',
  'hevm',
  'hevs',
  'mif1',
  'msf1',
]);

function ascii(bytes: Uint8Array, start: number, length: number): string {
  let text = '';
  for (let i = start; i < start + length && i < bytes.length; i += 1) {
    text += String.fromCharCode(bytes[i] ?? 0);
  }
  return text;
}

/** What the first bytes say the file is. */
export function detectFormat(bytes: Uint8Array): DetectedFormat {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return 'jpeg';
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= png.length && png.every((b, i) => bytes[i] === b)) return 'png';
  const gif = ascii(bytes, 0, 6);
  if (gif === 'GIF87a' || gif === 'GIF89a') return 'gif';
  if (bytes.length >= 12 && ascii(bytes, 4, 4) === 'ftyp' && HEIC_BRANDS.has(ascii(bytes, 8, 4)))
    return 'heic';
  return 'unknown';
}

/** The server stores JPEG and PNG input only; HEIC is converted by the browser or refused. */
export function serverAccepts(format: DetectedFormat): format is 'jpeg' | 'png' {
  return format === 'jpeg' || format === 'png';
}

export type PickedKind = 'jpeg' | 'png' | 'heic';

/** The guest screen's check of a picked original (name and browser type). null: not allowed. */
export function pickedKind(file: {
  readonly name: string;
  readonly type: string;
}): PickedKind | null {
  const type = file.type.toLowerCase();
  const extension = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase() ?? '';
  if (
    type === 'image/jpeg' ||
    type === 'image/jpg' ||
    (type === '' && ['jpg', 'jpeg'].includes(extension))
  )
    return 'jpeg';
  if (type === 'image/png' || (type === '' && extension === 'png')) return 'png';
  if (
    type === 'image/heic' ||
    type === 'image/heif' ||
    type === 'image/heic-sequence' ||
    type === 'image/heif-sequence' ||
    ((type === '' || type === 'application/octet-stream') && ['heic', 'heif'].includes(extension))
  )
    return 'heic';
  return null;
}

export type OriginalCheck =
  | { readonly ok: true; readonly kind: PickedKind }
  | { readonly ok: false; readonly reason: 'TOO_LARGE' | 'INVALID_FORMAT' };

/** BR2.2 on the guest screen: 10 MB or less, and JPG, PNG or HEIC. Size is checked first. */
export function checkPicked(file: {
  readonly name: string;
  readonly type: string;
  readonly size: number;
}): OriginalCheck {
  if (file.size > MAX_FILE_BYTES) return { ok: false, reason: 'TOO_LARGE' };
  const kind = pickedKind(file);
  return kind === null ? { ok: false, reason: 'INVALID_FORMAT' } : { ok: true, kind };
}
