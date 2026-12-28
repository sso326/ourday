/**
 * C4 contract change for U7 (U7 functional design BR2.2, code generation plan Step 2-3):
 * GardenLayerHost.showWholeGarden(on). On: the camera stops following the guest's avatar and
 * holds the middle of the garden at the zoom that fits the whole garden; walking does not
 * bring the following back. Off: zoom 2 and following again. A layer that goes away while it
 * had the whole garden on gives the following back.
 *
 * The host and the camera rules are checked here with a recording canvas and a recording
 * camera driver; garden-scene.ts wires the same two pieces to Phaser. Written before the
 * implementation.
 */
import { describe, expect, expectTypeOf, it } from 'vitest';
import { WORLD_HEIGHT, WORLD_WIDTH, type Position } from '@contracts/garden-realtime';
import type { GardenLayerHost } from '@contracts/guest-app-slots';
import { GARDEN_MAP, tileCenter } from '../../domain/garden-map';
import { LayerHost, type LayerCanvas } from '../../client/garden/layer-host';
import {
  GuestCamera,
  GUEST_ZOOM,
  wholeGardenFitZoom,
  type CameraDriver,
  type ScreenSize,
} from '../../client/garden/view-variant';

const CENTRE: Position = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };
const PHONE: ScreenSize = { width: 390, height: 844 };

type CameraCall =
  | { readonly kind: 'follow'; readonly zoom: number }
  | { readonly kind: 'hold'; readonly centre: Position; readonly zoom: number }
  | { readonly kind: 'move'; readonly point: Position; readonly zoom: number };

/** A camera driver that records what it was told and has a screen size the test can change. */
function recordingDriver(screen: ScreenSize = PHONE) {
  const calls: CameraCall[] = [];
  let size = screen;
  const driver: CameraDriver = {
    followSelf: (zoom) => void calls.push({ kind: 'follow', zoom }),
    holdOn: (centre, zoom) => void calls.push({ kind: 'hold', centre, zoom }),
    moveTo: (point, zoom) => void calls.push({ kind: 'move', point, zoom }),
    screen: () => size,
  };
  return {
    driver,
    calls,
    last: () => calls[calls.length - 1],
    resize(next: ScreenSize) {
      size = next;
    },
  };
}

/** The guest garden as garden-scene.ts wires it: layer hosts talk to one GuestCamera. */
function guestGarden(screen?: ScreenSize) {
  const rec = recordingDriver(screen);
  const camera = new GuestCamera(rec.driver);
  camera.start();
  const canvas: LayerCanvas = {
    sheet: () => null,
    hasFrame: () => false,
    image: () => ({ destroy: () => undefined }),
    mark: () => ({ destroy: () => undefined }),
    label: () => ({ destroy: () => undefined }),
    focusTile: (tile) => camera.focus(tileCenter(tile)),
    wholeGarden: (on) => camera.showWholeGarden(on),
    forget: () => undefined,
  };
  return { rec, camera, host: () => new LayerHost(canvas, GARDEN_MAP) };
}

describe('C4 GardenLayerHost.showWholeGarden', () => {
  it('is an optional host method that takes on or off and returns nothing', () => {
    expectTypeOf<NonNullable<GardenLayerHost['showWholeGarden']>>().parameters.toEqualTypeOf<
      [boolean]
    >();
    expectTypeOf<NonNullable<GardenLayerHost['showWholeGarden']>>().returns.toEqualTypeOf<void>();
  });

  it('starts by following the own avatar at zoom 2 (unchanged)', () => {
    const g = guestGarden();
    expect(g.rec.calls).toEqual([{ kind: 'follow', zoom: GUEST_ZOOM }]);
    expect(g.camera.isWholeGarden()).toBe(false);
  });

  it('rotates without shrinking art, labels or touch targets', () => {
    const g = guestGarden();
    g.rec.resize({ width: 844, height: 390 });
    g.camera.resized();
    expect(g.rec.calls).toEqual([{ kind: 'follow', zoom: GUEST_ZOOM }]);
    g.camera.focus(tileCenter({ x: 5, y: 5 }));
    expect(g.rec.last()).toEqual({ kind: 'move', point: tileCenter({ x: 5, y: 5 }), zoom: GUEST_ZOOM });
    g.rec.resize(PHONE);
    g.camera.resized();
    expect(g.rec.last()).toEqual({ kind: 'move', point: tileCenter({ x: 5, y: 5 }), zoom: GUEST_ZOOM });
    g.camera.selfWalking();
    expect(g.rec.last()).toEqual({ kind: 'follow', zoom: GUEST_ZOOM });
  });

  it('on: stops following and holds the middle of the garden at the fitted zoom', () => {
    const g = guestGarden();
    g.host().showWholeGarden(true);
    expect(g.rec.last()).toEqual({
      kind: 'hold',
      centre: CENTRE,
      zoom: wholeGardenFitZoom(PHONE.width, PHONE.height),
    });
    expect(g.camera.isWholeGarden()).toBe(true);
    expect(g.camera.zoom()).toBeLessThan(1);
  });

  it('while on, the avatar walking does not bring the following back', () => {
    const g = guestGarden();
    g.host().showWholeGarden(true);
    const before = g.rec.calls.length;
    g.camera.selfWalking();
    g.camera.selfWalking();
    expect(g.rec.calls).toHaveLength(before);
  });

  it('off: zoom 2 and following the avatar again', () => {
    const g = guestGarden();
    const host = g.host();
    host.showWholeGarden(true);
    host.showWholeGarden(false);
    expect(g.rec.last()).toEqual({ kind: 'follow', zoom: GUEST_ZOOM });
    expect(g.camera.isWholeGarden()).toBe(false);
    expect(g.camera.zoom()).toBe(GUEST_ZOOM);
  });

  it('asking for what is already shown changes nothing', () => {
    const g = guestGarden();
    const host = g.host();
    host.showWholeGarden(false);
    expect(g.rec.calls).toHaveLength(1);
    host.showWholeGarden(true);
    host.showWholeGarden(true);
    expect(g.rec.calls.filter((c) => c.kind === 'hold')).toHaveLength(1);
  });

  it('fits the garden again when the screen turns while on, and not while off', () => {
    const g = guestGarden();
    g.camera.resized();
    expect(g.rec.calls).toHaveLength(1);
    g.host().showWholeGarden(true);
    g.rec.resize({ width: 844, height: 390 });
    g.camera.resized();
    expect(g.rec.last()).toEqual({
      kind: 'hold',
      centre: CENTRE,
      zoom: wholeGardenFitZoom(844, 390),
    });
  });

  it('a layer that goes away (detach) while it had the whole garden on gives the following back', () => {
    const g = guestGarden();
    const host = g.host();
    host.showWholeGarden(true);
    host.dispose();
    expect(g.rec.last()).toEqual({ kind: 'follow', zoom: GUEST_ZOOM });
    expect(g.camera.isWholeGarden()).toBe(false);
    // A disposed host cannot turn it on again.
    host.showWholeGarden(true);
    expect(g.camera.isWholeGarden()).toBe(false);
  });

  it('another layer going away leaves the whole garden on', () => {
    const g = guestGarden();
    const memory = g.host();
    const flowers = g.host();
    memory.showWholeGarden(true);
    flowers.dispose();
    expect(g.camera.isWholeGarden()).toBe(true);
  });

  it('focusTile while off: moves there at zoom 2, and the walk follows again', () => {
    const g = guestGarden();
    g.host().focusTile({ x: 3, y: 3 });
    expect(g.rec.last()).toEqual({
      kind: 'move',
      point: tileCenter({ x: 3, y: 3 }),
      zoom: GUEST_ZOOM,
    });
    g.camera.selfWalking();
    expect(g.rec.last()).toEqual({ kind: 'follow', zoom: GUEST_ZOOM });
  });

  it('focusTile while on: goes to the tile at zoom 2; the next step brings the whole garden back', () => {
    const g = guestGarden();
    g.host().showWholeGarden(true);
    const whole = g.rec.last();
    g.host().focusTile({ x: 3, y: 3 });
    expect(g.rec.last()).toEqual({
      kind: 'move',
      point: tileCenter({ x: 3, y: 3 }),
      zoom: GUEST_ZOOM,
    });
    expect(g.camera.zoom()).toBe(GUEST_ZOOM);
    // The whole-garden view is still the one to come back to, so its button keeps its name.
    expect(g.camera.isWholeGarden()).toBe(true);

    g.camera.selfWalking();
    expect(g.rec.last()).toEqual(whole);
    const after = g.rec.calls.length;
    g.camera.selfWalking();
    expect(g.rec.calls).toHaveLength(after);
  });

  it('turning the whole garden off from a focused tile follows the avatar', () => {
    const g = guestGarden();
    const host = g.host();
    host.showWholeGarden(true);
    host.focusTile({ x: 3, y: 3 });
    host.showWholeGarden(false);
    expect(g.rec.last()).toEqual({ kind: 'follow', zoom: GUEST_ZOOM });
  });

  it('the screen turning does not pull the camera off a focused tile', () => {
    const g = guestGarden();
    g.host().showWholeGarden(true);
    g.host().focusTile({ x: 3, y: 3 });
    g.rec.resize({ width: 844, height: 390 });
    g.camera.resized();
    expect(g.rec.last()).toEqual({ kind: 'move', point: tileCenter({ x: 3, y: 3 }), zoom: GUEST_ZOOM });
    g.camera.selfWalking();
    expect(g.rec.last()).toEqual({
      kind: 'hold',
      centre: CENTRE,
      zoom: wholeGardenFitZoom(844, 390),
    });
  });

  it('a canvas without a guest camera (the venue screen) ignores it', () => {
    const canvas: LayerCanvas = {
      sheet: () => null,
      hasFrame: () => false,
      image: () => ({ destroy: () => undefined }),
      mark: () => ({ destroy: () => undefined }),
      label: () => ({ destroy: () => undefined }),
      focusTile: () => undefined,
      forget: () => undefined,
    };
    const host = new LayerHost(canvas, GARDEN_MAP);
    expect(() => host.showWholeGarden(true)).not.toThrow();
    expect(() => host.dispose()).not.toThrow();
  });
});
