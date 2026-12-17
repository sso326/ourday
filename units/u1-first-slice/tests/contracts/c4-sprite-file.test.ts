/**
 * C4 contract change for the U6 follow-up (U6 code generation plan Step 26, decided by both
 * 2026-12-17): a garden layer can draw one file of a multi-file approved asset (the path
 * petals GAR-010 `plum-petals-path.png`) by passing `file` to showSprite / showLargeSprite.
 * - Without `file` everything works as before (U4 flowers, U6 bloom and couple).
 * - A folder entry needs `file`, one of the files the catalog lists for it; a single-file
 *   entry takes none. Anything else is not drawn and is logged (console.warn).
 * - An asset the catalog did not approve is still refused, as before, without a log.
 * - The guest page boot data carries each folder entry's `files`, so the browser can check.
 */
import { afterAll, beforeAll, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { GardenLayerHost } from '@contracts/guest-app-slots';
import { approvedAssetUrl, type BootAsset } from '../../client/asset-files';
import {
  LayerHost,
  layerSheetSource,
  reportLayerRefusal,
  TILE_FRAME,
  type FrameSize,
  type LayerCanvas,
  type LayerSheet,
} from '../../client/garden/layer-host';
import { GARDEN_MAP } from '../../domain/garden-map';
import { readBoot, sendHttp, startTestServer, type TestServer } from '../support/test-server';

const ASSETS: readonly BootAsset[] = [
  {
    id: 'GAR-010',
    path: 'assets/pixel/garden/overlays/',
    files: ['plum-petals-falling.png', 'plum-petals-path.png'],
  },
  { id: 'GAR-009', path: 'assets/pixel/garden/plum-bloom.png' },
  { id: 'INT-001', path: 'assets/pixel/interactions/flowers.png' },
];
const APPROVED = new Set(['GAR-010', 'GAR-009', 'INT-001']);
const PATH_TILE = { x: 18, y: 12 } as const;
const BLOOM = { width: 96, height: 96 } as const;

/** A canvas that records what it was asked to load, with the file, and draws at once. */
function recordingCanvas() {
  const requested: { asset: string; frame: FrameSize; file: string | undefined }[] = [];
  const drawn: string[] = [];
  const canvas: LayerCanvas = {
    sheet(asset, frame, file): LayerSheet | null {
      const source = layerSheetSource(ASSETS, APPROVED, asset, frame, file);
      if (!source.ok) return null;
      requested.push({ asset, frame, file });
      return { key: source.value.key, loaded: true };
    },
    hasFrame: (_key, frame) => frame >= 0 && frame < 4,
    image(sheet, frame) {
      drawn.push(`${sheet}#${frame}`);
      return { destroy: () => undefined };
    },
    mark: () => ({ destroy: () => undefined }),
    label: () => ({ destroy: () => undefined }),
    focusTile: () => undefined,
    forget: () => undefined,
  };
  return { canvas, requested, drawn };
}

describe('C4 showSprite / showLargeSprite with a file', () => {
  it('both take an optional file as their last value', () => {
    expectTypeOf<GardenLayerHost['showSprite']>().parameter(4).toEqualTypeOf<string | undefined>();
    expectTypeOf<NonNullable<GardenLayerHost['showLargeSprite']>>()
      .parameter(5)
      .toEqualTypeOf<string | undefined>();
  });

  it('draws the listed file of a folder entry on the tile (the path petals)', () => {
    const c = recordingCanvas();
    const host = new LayerHost(c.canvas, GARDEN_MAP);
    expect(host.showSprite('petals:18-12', PATH_TILE, 'GAR-010', 1, 'plum-petals-path.png')).toBe(
      true,
    );
    expect(c.requested).toEqual([
      { asset: 'GAR-010', frame: TILE_FRAME, file: 'plum-petals-path.png' },
    ]);
    expect(c.drawn).toEqual(['layer-GAR-010/plum-petals-path.png#1']);
  });

  it('passes the file for a large frame too', () => {
    const c = recordingCanvas();
    const host = new LayerHost(c.canvas, GARDEN_MAP);
    expect(
      host.showLargeSprite('big', PATH_TILE, 'GAR-010', 0, BLOOM, 'plum-petals-falling.png'),
    ).toBe(true);
    expect(c.requested).toEqual([
      { asset: 'GAR-010', frame: BLOOM, file: 'plum-petals-falling.png' },
    ]);
    expect(c.drawn).toEqual(['layer-GAR-010/plum-petals-falling.png-96x96#0']);
  });

  it('without a file works as before: same sheet key, no file asked for', () => {
    const c = recordingCanvas();
    const host = new LayerHost(c.canvas, GARDEN_MAP);
    expect(host.showSprite('flower', { x: 16, y: 12 }, 'INT-001', 2)).toBe(true);
    expect(host.showLargeSprite('bloom', { x: 18, y: 9 }, 'GAR-009', 2, BLOOM)).toBe(true);
    expect(c.requested.map((r) => r.file)).toEqual([undefined, undefined]);
    expect(c.drawn).toEqual(['layer-INT-001#2', 'layer-GAR-009-96x96#2']);
  });

  it('a file the catalog does not list, a folder without a file, or a file on a single-file entry draws nothing', () => {
    const c = recordingCanvas();
    const host = new LayerHost(c.canvas, GARDEN_MAP);
    expect(host.showSprite('a', PATH_TILE, 'GAR-010', 0, 'plum-petals-extra.png')).toBe(false);
    expect(host.showSprite('b', PATH_TILE, 'GAR-010', 0)).toBe(false);
    expect(host.showSprite('c', PATH_TILE, 'GAR-009', 0, 'plum-bloom.png')).toBe(false);
    expect(host.showSprite('d', PATH_TILE, 'GAR-010', 0, '../secret.png')).toBe(false);
    expect(c.drawn).toEqual([]);
  });

  it('an asset the catalog did not approve is still refused', () => {
    const c = recordingCanvas();
    const host = new LayerHost(c.canvas, GARDEN_MAP);
    expect(host.showSprite('x', PATH_TILE, 'GAR-404', 0, 'plum-petals-path.png')).toBe(false);
    expect(c.drawn).toEqual([]);
  });
});

describe('layerSheetSource (the URL and sheet key the garden view loads)', () => {
  it('gives the file URL and a key per file and frame size', () => {
    expect(
      layerSheetSource(ASSETS, APPROVED, 'GAR-010', TILE_FRAME, 'plum-petals-path.png'),
    ).toEqual({
      ok: true,
      value: {
        url: '/assets/pixel/garden/overlays/plum-petals-path.png',
        key: 'layer-GAR-010/plum-petals-path.png',
      },
    });
    expect(layerSheetSource(ASSETS, APPROVED, 'GAR-009', BLOOM)).toEqual({
      ok: true,
      value: { url: '/assets/pixel/garden/plum-bloom.png', key: 'layer-GAR-009-96x96' },
    });
  });

  it('names why it refused', () => {
    const code = (id: string, file?: string) => {
      const source = layerSheetSource(ASSETS, APPROVED, id, TILE_FRAME, file);
      return source.ok ? 'ok' : source.error.code;
    };
    expect(code('GAR-404')).toBe('NOT_APPROVED');
    expect(code('GAR-010')).toBe('FILE_REQUIRED');
    expect(code('GAR-010', 'plum-petals-extra.png')).toBe('FILE_NOT_LISTED');
    expect(code('GAR-010', '../flowers.png')).toBe('FILE_NOT_LISTED');
    expect(code('GAR-009', 'plum-bloom.png')).toBe('FILE_NOT_EXPECTED');
  });

  it('logs a file refusal, but not an unapproved asset (refused quietly as before)', () => {
    const warn = vi.fn();
    const refusal = (id: string, file?: string) => {
      const source = layerSheetSource(ASSETS, APPROVED, id, TILE_FRAME, file);
      if (!source.ok) reportLayerRefusal(source.error, warn);
    };
    refusal('GAR-010', 'plum-petals-extra.png');
    refusal('GAR-010');
    refusal('GAR-404');
    expect(warn).toHaveBeenCalledTimes(2);
    expect(String(warn.mock.calls[0]?.[0])).toContain('GAR-010');
    expect(String(warn.mock.calls[0]?.[0])).toContain('plum-petals-extra.png');
  });
});

describe('C4 assetUrl follows the catalog file list', () => {
  it('a listed file gives its URL; an unlisted one gives undefined', () => {
    expect(approvedAssetUrl(ASSETS, 'GAR-010', 'plum-petals-path.png')).toBe(
      '/assets/pixel/garden/overlays/plum-petals-path.png',
    );
    expect(approvedAssetUrl(ASSETS, 'GAR-010', 'plum-petals-extra.png')).toBeUndefined();
    expect(approvedAssetUrl(ASSETS, 'GAR-009')).toBe('/assets/pixel/garden/plum-bloom.png');
  });
});

describe('the guest page boot data', () => {
  let server: TestServer;
  beforeAll(async () => {
    server = await startTestServer({ catalog: 'real' });
  });
  afterAll(async () => {
    await server.close();
  });

  it('lists the files of each approved folder entry, and none for a single file', async () => {
    const page = await sendHttp(`${server.baseUrl}/garden`);
    const boot = readBoot(page.text) as { assets: BootAsset[] };
    const petals = boot.assets.find((a) => a.id === 'GAR-010');
    expect(petals?.files).toEqual(['plum-petals-falling.png', 'plum-petals-path.png']);
    const bloom = boot.assets.find((a) => a.id === 'GAR-009');
    expect(bloom).toBeDefined();
    expect(bloom?.files).toBeUndefined();
  });
});
