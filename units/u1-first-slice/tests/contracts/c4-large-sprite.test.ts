/**
 * C4 contract change for U6 (U6 code generation plan Step 2-3, functional design "Batch 04
 * 에셋"): GardenLayerHost.showLargeSprite draws one frame of an approved sprite sheet whose
 * frames are bigger than a tile (the 96 x 96 plum bloom stages, the 32 x 48 couple avatars).
 * The frame's bottom centre sits on the tile's bottom centre. The host logic is checked here
 * with a recording canvas; garden-scene.ts is the Phaser canvas behind it.
 */
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { GardenLayerHost, LargeSpriteSize } from '@contracts/guest-app-slots';
import { GARDEN_MAP } from '../../domain/garden-map';
import {
  LayerHost,
  largeSpritePlacement,
  type FrameSize,
  type LayerCanvas,
  type LayerDrawing,
  type LayerSheet,
} from '../../client/garden/layer-host';

const PLUM_TRUNK = { x: 17, y: 9 } as const; // 'M' in the shared map, blocked
const GRASS_BELOW = { x: 17, y: 10 } as const; // walkable grass under the plum island
const BLOOM = { width: 96, height: 96 } as const;
const AVATAR = { width: 32, height: 48 } as const;

interface DrawnImage {
  readonly id: number;
  readonly sheet: string;
  readonly frame: number;
  readonly x: number;
  readonly y: number;
  readonly depth: number;
  destroyed: boolean;
}

/** A canvas that approves some assets, loads sheets when told to, and records drawings. */
function recordingCanvas(approved: readonly string[], frames = 3) {
  const images: DrawnImage[] = [];
  const requested: { asset: string; frame: FrameSize }[] = [];
  const loaded = new Set<string>();
  let autoLoad = true;
  let counter = 0;
  const forgotten: LayerHost[] = [];
  const sheetKey = (asset: string, frame: FrameSize) =>
    `layer-${asset}-${frame.width}x${frame.height}`;
  const drawing = (image: DrawnImage): LayerDrawing => ({
    destroy: () => {
      image.destroyed = true;
    },
  });
  const canvas: LayerCanvas = {
    sheet(asset, frame): LayerSheet | null {
      if (!approved.includes(asset)) return null;
      requested.push({ asset, frame });
      const key = sheetKey(asset, frame);
      if (autoLoad) loaded.add(key);
      return { key, loaded: loaded.has(key) };
    },
    hasFrame: (_key, frame) => frame >= 0 && frame < frames,
    image(sheet, frame, x, y, depth) {
      counter += 1;
      const image: DrawnImage = { id: counter, sheet, frame, x, y, depth, destroyed: false };
      images.push(image);
      return drawing(image);
    },
    mark: () => ({ destroy: () => undefined }),
    label: () => ({ destroy: () => undefined }),
    focusTile: () => undefined,
    forget: (host) => void forgotten.push(host),
  };
  return {
    canvas,
    images,
    requested,
    forgotten,
    live: () => images.filter((i) => !i.destroyed),
    holdLoading: () => {
      autoLoad = false;
    },
    finishLoading: (asset: string, frame: FrameSize) => loaded.add(sheetKey(asset, frame)),
    sheetKey,
  };
}

describe('C4 GardenLayerHost.showLargeSprite', () => {
  it('is part of the layer host and takes a frame size in px', () => {
    expectTypeOf<LargeSpriteSize>().toEqualTypeOf<{
      readonly width: number;
      readonly height: number;
    }>();
    expectTypeOf<
      NonNullable<GardenLayerHost['showLargeSprite']>
    >().returns.toEqualTypeOf<boolean>();
  });

  it('draws one 96 x 96 frame with its bottom centre on the tile bottom centre (the plum covers GAR-008)', () => {
    const c = recordingCanvas(['GAR-009']);
    const host = new LayerHost(c.canvas, GARDEN_MAP);
    expect(host.showLargeSprite('bloom', PLUM_TRUNK, 'GAR-009', 2, BLOOM)).toBe(true);
    expect(c.requested).toEqual([{ asset: 'GAR-009', frame: BLOOM }]);
    const [image] = c.live();
    // Same place as GAR-008: one tile left of the trunk, two rows up.
    expect(image).toMatchObject({ frame: 2, x: 16 * 32, y: 7 * 32 });
    // GAR-008 sits at depth (trunk row + 1) * 32; the bloom stage is drawn in front of it.
    expect(image?.depth).toBeGreaterThan((PLUM_TRUNK.y + 1) * 32);
    // ...and still behind an avatar standing on the row below the trunk.
    expect(image?.depth).toBeLessThan((PLUM_TRUNK.y + 1) * 32 + 16);
  });

  it('draws a 32 x 48 avatar frame standing on a walkable tile, just behind a guest on that tile', () => {
    const c = recordingCanvas(['CHR-008']);
    const host = new LayerHost(c.canvas, GARDEN_MAP);
    expect(host.showLargeSprite('bride', GRASS_BELOW, 'CHR-008', 0, AVATAR)).toBe(true);
    const [image] = c.live();
    expect(image).toMatchObject({ x: 17 * 32, y: 10 * 32 + 32 - 48 });
    const avatarDepth = GRASS_BELOW.y * 32 + 16; // a guest standing on the tile sorts by its feet
    expect(image?.depth).toBeLessThan(avatarDepth);
    expect(image?.depth).toBeGreaterThan(avatarDepth - 1); // in front of flat 32 px layer sprites
  });

  it('returns false and draws nothing for an asset the catalog did not approve (FR13.1)', () => {
    const c = recordingCanvas([]);
    const host = new LayerHost(c.canvas, GARDEN_MAP);
    expect(host.showLargeSprite('bloom', PLUM_TRUNK, 'GAR-009', 0, BLOOM)).toBe(false);
    expect(c.images).toEqual([]);
  });

  it('removes what a key showed when the asset turns out unapproved', () => {
    const c = recordingCanvas(['CHR-008']);
    const host = new LayerHost(c.canvas, GARDEN_MAP);
    host.showLargeSprite('couple', GRASS_BELOW, 'CHR-008', 0, AVATAR);
    expect(host.showLargeSprite('couple', GRASS_BELOW, 'CHR-999', 0, AVATAR)).toBe(false);
    expect(c.live()).toEqual([]);
  });

  it('replaces what the same key showed before', () => {
    const c = recordingCanvas(['GAR-009']);
    const host = new LayerHost(c.canvas, GARDEN_MAP);
    host.showLargeSprite('bloom', PLUM_TRUNK, 'GAR-009', 0, BLOOM);
    host.showLargeSprite('bloom', PLUM_TRUNK, 'GAR-009', 1, BLOOM);
    host.showLargeSprite('bloom', PLUM_TRUNK, 'GAR-009', 2, BLOOM);
    expect(c.live().map((i) => i.frame)).toEqual([2]);
    expect(c.images).toHaveLength(3);
  });

  it('is cleared by remove and clear, like the other layer objects', () => {
    const c = recordingCanvas(['GAR-009', 'CHR-008', 'CHR-009']);
    const host = new LayerHost(c.canvas, GARDEN_MAP);
    host.showLargeSprite('bloom', PLUM_TRUNK, 'GAR-009', 2, BLOOM);
    host.showLargeSprite('bride', GRASS_BELOW, 'CHR-008', 0, AVATAR);
    host.showLargeSprite('groom', { x: 19, y: 10 }, 'CHR-009', 0, AVATAR);
    host.remove('bride');
    expect(c.live().map((i) => i.sheet)).toEqual([
      c.sheetKey('GAR-009', BLOOM),
      c.sheetKey('CHR-009', AVATAR),
    ]);
    host.clear();
    expect(c.live()).toEqual([]);
  });

  it('waits for a sheet that is still loading and draws it when it arrives, unless removed first', () => {
    const c = recordingCanvas(['GAR-009', 'CHR-008']);
    c.holdLoading();
    const host = new LayerHost(c.canvas, GARDEN_MAP);
    expect(host.showLargeSprite('bloom', PLUM_TRUNK, 'GAR-009', 1, BLOOM)).toBe(true);
    expect(host.showLargeSprite('bride', GRASS_BELOW, 'CHR-008', 0, AVATAR)).toBe(true);
    expect(c.images).toEqual([]);
    host.remove('bride');

    c.finishLoading('GAR-009', BLOOM);
    c.finishLoading('CHR-008', AVATAR);
    host.drawWaiting(c.sheetKey('GAR-009', BLOOM));
    host.drawWaiting(c.sheetKey('CHR-008', AVATAR));
    expect(c.live().map((i) => [i.sheet, i.frame])).toEqual([[c.sheetKey('GAR-009', BLOOM), 1]]);
  });

  it('refuses a size that is not a whole number of px, and a frame outside the sheet draws nothing', () => {
    const c = recordingCanvas(['GAR-009']);
    const host = new LayerHost(c.canvas, GARDEN_MAP);
    expect(host.showLargeSprite('a', PLUM_TRUNK, 'GAR-009', 0, { width: 0, height: 96 })).toBe(
      false,
    );
    expect(host.showLargeSprite('b', PLUM_TRUNK, 'GAR-009', 0, { width: 96.5, height: 96 })).toBe(
      false,
    );
    expect(host.showLargeSprite('c', PLUM_TRUNK, 'GAR-009', -1, BLOOM)).toBe(false);
    expect(host.showLargeSprite('d', PLUM_TRUNK, 'GAR-009', 7, BLOOM)).toBe(true);
    expect(c.images).toEqual([]);
  });

  it('draws nothing after the host is disposed', () => {
    const c = recordingCanvas(['GAR-009']);
    const host = new LayerHost(c.canvas, GARDEN_MAP);
    host.showLargeSprite('bloom', PLUM_TRUNK, 'GAR-009', 2, BLOOM);
    host.dispose();
    expect(c.live()).toEqual([]);
    expect(c.forgotten).toEqual([host]);
    expect(host.showLargeSprite('bloom', PLUM_TRUNK, 'GAR-009', 2, BLOOM)).toBe(false);
  });
});

describe('largeSpritePlacement', () => {
  it('puts the frame bottom centre on the tile bottom centre for any frame size', () => {
    expect(
      largeSpritePlacement({ x: 4, y: 4 }, { width: 64, height: 64 }, GARDEN_MAP),
    ).toMatchObject({ x: 4 * 32 + 16 - 32, y: 4 * 32 + 32 - 64 });
    expect(
      largeSpritePlacement({ x: 1, y: 1 }, { width: 32, height: 32 }, GARDEN_MAP),
    ).toMatchObject({ x: 32, y: 32 });
  });
});

describe('C4 showSprite keeps its 32 x 32 behaviour (U4 flowers)', () => {
  it('draws the frame on the tile, just behind a guest standing there', () => {
    const c = recordingCanvas(['INT-001']);
    const host = new LayerHost(c.canvas, GARDEN_MAP);
    expect(host.showSprite('flower', { x: 16, y: 12 }, 'INT-001', 1)).toBe(true);
    expect(c.requested).toEqual([{ asset: 'INT-001', frame: { width: 32, height: 32 } }]);
    expect(c.live()).toMatchObject([{ frame: 1, x: 16 * 32, y: 12 * 32, depth: 12 * 32 + 15 }]);
    expect(host.showSprite('flower', { x: 16, y: 12 }, 'INT-404', 1)).toBe(false);
    expect(c.live()).toEqual([]);
  });
});
