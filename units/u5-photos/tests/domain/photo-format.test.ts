// BR2.2 format and size checks (plan Step 10).
import { describe, expect, it } from 'vitest';
import { checkPicked, detectFormat, pickedKind, serverAccepts } from '../../domain/photo-format';
import { MAX_FILE_BYTES } from '../../domain/photo-limits';
import { BROKEN_JPEG, GIF_BYTES, HEIC_BYTES, jpegPhoto, pngPhoto } from '../support/test-photos';

const ftyp = (brand: string) =>
  new Uint8Array([0, 0, 0, 24, ...Buffer.from('ftyp'), ...Buffer.from(brand), 0, 0, 0, 0]);

describe('detectFormat (server side, by first bytes only)', () => {
  it('knows real JPEG and PNG pictures', async () => {
    expect(detectFormat(await jpegPhoto())).toBe('jpeg');
    expect(detectFormat(await pngPhoto())).toBe('png');
  });

  it('calls GIF content GIF and HEIC content HEIC, whatever the name', () => {
    expect(detectFormat(GIF_BYTES)).toBe('gif');
    expect(detectFormat(HEIC_BYTES)).toBe('heic');
    for (const brand of ['heic', 'heix', 'mif1', 'msf1', 'hevc'])
      expect(detectFormat(ftyp(brand))).toBe('heic');
  });

  it('calls anything else unknown, including short and empty input and an MP4 ftyp', () => {
    expect(detectFormat(new Uint8Array())).toBe('unknown');
    expect(detectFormat(new Uint8Array([0xff, 0xd8]))).toBe('unknown');
    expect(detectFormat(ftyp('isom'))).toBe('unknown');
    expect(detectFormat(Buffer.from('hello world, not a picture'))).toBe('unknown');
  });

  it('a broken JPEG still starts like a JPEG (sharp refuses it later)', () => {
    expect(detectFormat(BROKEN_JPEG)).toBe('jpeg');
  });

  it('the server accepts only JPEG and PNG', () => {
    expect(serverAccepts('jpeg')).toBe(true);
    expect(serverAccepts('png')).toBe(true);
    for (const f of ['heic', 'gif', 'unknown'] as const) expect(serverAccepts(f)).toBe(false);
  });
});

describe('checkPicked (guest screen, by name, type and size)', () => {
  it('accepts JPG, PNG and HEIC of exactly 10 MB', () => {
    expect(checkPicked({ name: 'a.jpg', type: 'image/jpeg', size: MAX_FILE_BYTES })).toEqual({
      ok: true,
      kind: 'jpeg',
    });
    expect(checkPicked({ name: 'a.png', type: 'image/png', size: 1 })).toEqual({
      ok: true,
      kind: 'png',
    });
    expect(checkPicked({ name: 'IMG_1.HEIC', type: 'image/heic', size: 1 })).toEqual({
      ok: true,
      kind: 'heic',
    });
    expect(checkPicked({ name: 'IMG_1.heic', type: '', size: 1 })).toEqual({
      ok: true,
      kind: 'heic',
    });
  });

  it('refuses 10 MB + 1 byte before looking at the type', () => {
    expect(checkPicked({ name: 'a.gif', type: 'image/gif', size: MAX_FILE_BYTES + 1 })).toEqual({
      ok: false,
      reason: 'TOO_LARGE',
    });
  });

  it('refuses GIF, WebP and a GIF type named .jpg', () => {
    for (const file of [
      { name: 'a.gif', type: 'image/gif' },
      { name: 'a.webp', type: 'image/webp' },
      { name: 'a.jpg', type: 'image/gif' },
    ])
      expect(pickedKind(file)).toBeNull();
    expect(checkPicked({ name: 'a.jpg', type: 'image/gif', size: 5 })).toEqual({
      ok: false,
      reason: 'INVALID_FORMAT',
    });
  });
});
