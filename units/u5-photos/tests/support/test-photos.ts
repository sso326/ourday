/**
 * Test pictures made inside the tests with sharp (unit-test-instructions "테스트 데이터"):
 * no photo file is kept in the repository. Each helper returns the encoded bytes.
 */
import { crc32 } from 'node:zlib';
import sharp from 'sharp';

const BG = { r: 120, g: 170, b: 110 };

/** A JPEG with camera EXIF and, optionally, a GPS entry and an orientation tag. */
export async function jpegPhoto(
  options: { width?: number; height?: number; orientation?: number; gps?: boolean } = {},
): Promise<Buffer> {
  const width = options.width ?? 200;
  const height = options.height ?? 100;
  let image = sharp({ create: { width, height, channels: 3, background: BG } })
    .jpeg({ quality: 80 })
    .withExif({
      IFD0: { Make: 'TestCam', Model: 'U5-Test' },
      ...(options.gps === false
        ? {}
        : { IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '37/1 33/1 0/1' } }),
    });
  if (options.orientation !== undefined)
    image = image.withMetadata({ orientation: options.orientation });
  return image.toBuffer();
}

/** A PNG with a transparent channel (sharp turns it into JPEG on a white ground). */
export async function pngPhoto(options: { width?: number; height?: number } = {}): Promise<Buffer> {
  return sharp({
    create: {
      width: options.width ?? 120,
      height: options.height ?? 80,
      channels: 4,
      background: { r: 10, g: 20, b: 200, alpha: 0.5 },
    },
  })
    .png()
    .toBuffer();
}

/** 3,163 x 3,163 = 10,004,569 pixels: just over the ten-megapixel input cap. Tiny on disk. */
export async function hugePng(): Promise<Buffer> {
  return sharp({ create: { width: 3163, height: 3163, channels: 3, background: BG } })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** A 1 x 1 GIF (format check only). */
export const GIF_BYTES = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64',
);

/** The head of an iPhone HEIC file (ftyp box, brand heic) followed by filler. */
export const HEIC_BYTES = Buffer.concat([
  Buffer.from([0x00, 0x00, 0x00, 0x18]),
  Buffer.from('ftypheic', 'latin1'),
  Buffer.from([0x00, 0x00, 0x00, 0x00]),
  Buffer.from('mif1heic', 'latin1'),
  Buffer.alloc(64, 7),
]);

/** Starts like a JPEG, then nothing a decoder can read. */
export const BROKEN_JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]),
  Buffer.alloc(400, 0x5a),
]);

/** Exactly `bytes` long and starting with the JPEG marker (size checks only). */
export function jpegLikeOfSize(bytes: number): Buffer {
  const buffer = Buffer.alloc(bytes, 0x11);
  buffer[0] = 0xff;
  buffer[1] = 0xd8;
  buffer[2] = 0xff;
  return buffer;
}

/**
 * A real, decodable JPEG of exactly `totalBytes`: comment segments (FF FE) padded in
 * right after the start marker. Used for the 10 MB boundary (AC5.1.2).
 */
export async function paddedJpeg(totalBytes: number): Promise<Buffer> {
  const base = await sharp({ create: { width: 64, height: 48, channels: 3, background: BG } })
    .jpeg()
    .toBuffer();
  const rest = base.subarray(2);
  const parts: Buffer[] = [Buffer.from([0xff, 0xd8])];
  let size = 2 + rest.length;
  while (size < totalBytes) {
    const room = totalBytes - size;
    if (room < 4) throw new Error(`cannot pad a JPEG to ${totalBytes} bytes`);
    const data = Math.min(65_533, room - 4);
    parts.push(
      Buffer.from([0xff, 0xfe, (data + 2) >> 8, (data + 2) & 0xff]),
      Buffer.alloc(data, 32),
    );
    size += 4 + data;
  }
  parts.push(rest);
  return Buffer.concat(parts);
}

/** A real, decodable PNG of exactly `totalBytes`: private ancillary chunks after IHDR. */
export async function paddedPng(totalBytes: number): Promise<Buffer> {
  const base = await sharp({ create: { width: 64, height: 48, channels: 3, background: BG } })
    .png()
    .toBuffer();
  const head = base.subarray(0, 33); // signature + IHDR chunk
  const parts: Buffer[] = [head];
  let size = base.length;
  while (size < totalBytes) {
    const room = totalBytes - size;
    if (room < 12) throw new Error(`cannot pad a PNG to ${totalBytes} bytes`);
    const data = Math.min(1 << 20, room - 12);
    const type = Buffer.from('zzZz', 'latin1');
    const body = Buffer.alloc(data, 1);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([type, body])));
    parts.push(length, type, body, crc);
    size += 12 + data;
  }
  parts.push(base.subarray(33));
  return Buffer.concat(parts);
}

/** Pixel size and whether any metadata survived. */
export async function inspect(bytes: Uint8Array): Promise<{
  format: string;
  width: number;
  height: number;
  hasExif: boolean;
  orientation: number | undefined;
}> {
  const meta = await sharp(bytes).metadata();
  return {
    format: meta.format,
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    hasExif: meta.exif !== undefined,
    orientation: meta.orientation,
  };
}
