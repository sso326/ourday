// BR3.1 to BR3.4 server image processing with the real sharp (plan Step 11).
import { describe, expect, it } from 'vitest';
import { createPhotoProcessor } from '../../server/image/photo-processor';
import { BROKEN_JPEG, hugePng, inspect, jpegPhoto, pngPhoto } from '../support/test-photos';

const processor = createPhotoProcessor();

async function processed(bytes: Uint8Array) {
  const result = await processor.process(bytes);
  if (!result.ok) throw new Error(`processing failed: ${result.error.code}`);
  return result.value;
}

describe('photo processor', () => {
  it('a large JPEG with GPS becomes a 1600 px JPEG and a 400 px thumbnail, both without photo information', async () => {
    const out = await processed(await jpegPhoto({ width: 2400, height: 1800, gps: true }));
    expect({ width: out.width, height: out.height }).toEqual({ width: 1600, height: 1200 });
    expect(await inspect(out.display)).toMatchObject({
      format: 'jpeg',
      width: 1600,
      height: 1200,
      hasExif: false,
    });
    expect(await inspect(out.thumb)).toMatchObject({
      format: 'jpeg',
      width: 400,
      height: 300,
      hasExif: false,
    });
  });

  it('applies rotation mark 6: a landscape-stored photo stands upright and keeps no mark', async () => {
    const out = await processed(await jpegPhoto({ width: 200, height: 100, orientation: 6 }));
    expect({ width: out.width, height: out.height }).toEqual({ width: 100, height: 200 });
    const info = await inspect(out.display);
    expect(info.orientation).toBeUndefined();
    expect(info.hasExif).toBe(false);
  });

  it('turns a PNG (with transparency) into a JPEG and never enlarges a small picture', async () => {
    const out = await processed(await pngPhoto({ width: 300, height: 500 }));
    expect(await inspect(out.display)).toMatchObject({ format: 'jpeg', width: 300, height: 500 });
    expect(await inspect(out.thumb)).toMatchObject({ width: 240, height: 400 });
  });

  it('refuses a PNG above 10 million pixels before decoding it (INVALID_FORMAT)', async () => {
    expect(await processor.process(await hugePng())).toMatchObject({
      ok: false,
      error: { code: 'INVALID_FORMAT', retryable: false },
    });
  });

  it('refuses a broken file and empty bytes', async () => {
    for (const bytes of [BROKEN_JPEG, new Uint8Array()]) {
      expect(await processor.process(bytes)).toMatchObject({
        ok: false,
        error: { code: 'INVALID_FORMAT' },
      });
    }
  });
});
