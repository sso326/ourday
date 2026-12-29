// rules.md BR3.1 to BR3.3; frontend-components.md MemoryLayer and MemoryBanner.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryLayer } from '../../client/memory-layer';
import { MemoryBanner } from '../../client/MemoryBanner';
import { createMemoryOverlay } from '../../client/MemoryOverlay';
import { BRIDE_TILE, GROOM_TILE, pathPetalTiles, PLUM_TRUNK_TILE } from '../../domain/memory-view';
import { MEMORY_ART } from '../../client/memory-art-slots';
import {
  APPROVED_ASSETS,
  createFakeHost,
  createFakeSlots,
  FESTIVAL,
  MEMORY,
  NORMAL,
} from './fake-slots';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function layerWith(approved = APPROVED_ASSETS) {
  const slots = createFakeSlots({ approved });
  return createMemoryLayer(MEMORY_ART, (id, file) => slots.assetUrl(id, file));
}

describe('memory layer', () => {
  it('keeps the full bloom after a real end without requiring read-only memory mode', () => {
    const layer = layerWith();
    const host = createFakeHost();
    layer.attach(host);
    layer.setGardenState(FESTIVAL);
    expect(host.drawn.has('bloom')).toBe(false);
    layer.setGardenState({ ...NORMAL, festivalEndedAt: '2027-02-27T05:00:00.000Z' });
    expect(host.drawn.get('bloom')?.frame).toBe(2);
    layer.setGardenState(NORMAL);
    expect(host.drawn.has('bloom')).toBe(false);
  });
  it('in memory draws the full bloom on the trunk and a petal on every path tile', () => {
    const layer = layerWith();
    const host = createFakeHost();
    layer.attach(host);
    layer.setGardenState(MEMORY);
    expect(host.drawn.get('bloom')).toEqual({
      key: 'bloom',
      tile: PLUM_TRUNK_TILE,
      asset: 'GAR-009',
      frame: 2,
      size: { width: 96, height: 96 },
    });
    const petals = [...host.drawn.values()].filter((s) => s.asset === 'GAR-010');
    expect(petals).toHaveLength(pathPetalTiles().length);
    expect(petals.every((p) => p.file === 'plum-petals-path.png')).toBe(true);
  });

  it('in memory draws the bride and groom, facing front at their own size', () => {
    const layer = layerWith();
    const host = createFakeHost();
    layer.attach(host);
    layer.setGardenState(MEMORY);
    const size = { width: 32, height: 48 };
    expect(host.drawn.get('bride')).toEqual({
      key: 'bride',
      tile: BRIDE_TILE,
      asset: 'CHR-008',
      frame: 0,
      size,
    });
    expect(host.drawn.get('groom')).toEqual({
      key: 'groom',
      tile: GROOM_TILE,
      asset: 'CHR-009',
      frame: 0,
      size,
    });
  });

  it('keeps the bloom and petals when the couple are not approved', () => {
    const { 'CHR-008': _bride, 'CHR-009': _groom, ...withoutCouple } = APPROVED_ASSETS;
    const layer = layerWith(withoutCouple);
    const host = createFakeHost({ approved: withoutCouple });
    layer.attach(host);
    layer.setGardenState(MEMORY);
    expect(host.drawn.has('bride')).toBe(false);
    expect(host.drawn.has('groom')).toBe(false);
    expect(host.drawn.size).toBe(1 + pathPetalTiles().length);
  });

  it('does not draw a picture that is not approved', () => {
    const { 'GAR-010': _petals, ...withoutPetals } = APPROVED_ASSETS;
    const layer = layerWith(withoutPetals);
    const host = createFakeHost({ approved: withoutPetals });
    layer.attach(host);
    layer.setGardenState(MEMORY);
    expect(host.drawn.has('bloom')).toBe(true);
    expect([...host.drawn.values()].some((s) => s.asset === 'GAR-010')).toBe(false);
  });

  it('removes what it drew when the mode leaves memory (a test may bring normal back)', () => {
    const layer = layerWith();
    const host = createFakeHost();
    layer.attach(host);
    layer.setGardenState(MEMORY);
    expect(host.drawn.size).toBeGreaterThan(0);
    layer.setGardenState(NORMAL);
    expect(host.drawn.size).toBe(0);
    layer.setGardenState(FESTIVAL);
    expect(host.drawn.size).toBe(0);
  });

  it('draws again on a new host after the garden view is rebuilt', () => {
    const layer = layerWith();
    layer.attach(createFakeHost());
    layer.setGardenState(MEMORY);
    layer.detach();
    const fresh = createFakeHost();
    layer.attach(fresh);
    expect(fresh.drawn.has('bloom')).toBe(true);
  });

  it('never uses a tap: the avatar walks', () => {
    const layer = layerWith();
    const tap = layer.attach(createFakeHost());
    layer.setGardenState(MEMORY);
    expect(tap({ x: PLUM_TRUNK_TILE.x, y: PLUM_TRUNK_TILE.y })).toEqual({
      handled: false,
      walk: true,
    });
  });

  it('skips the bloom and the couple on a host without showLargeSprite', () => {
    const layer = layerWith();
    const host = createFakeHost();
    const { showLargeSprite: _large, ...older } = host;
    layer.attach(older as typeof host);
    layer.setGardenState(MEMORY);
    expect(host.drawn.has('bloom')).toBe(false);
    expect(host.drawn.size).toBe(pathPetalTiles().length);
  });

  it('stays still: nothing is drawn again as time passes', () => {
    vi.useFakeTimers();
    const layer = layerWith();
    const host = createFakeHost();
    layer.attach(host);
    layer.setGardenState(MEMORY);
    const count = host.history.length;
    vi.advanceTimersByTime(60_000);
    layer.setGardenState({ ...MEMORY, photoUploadsOpen: true });
    expect(host.history.length).toBe(count);
  });
});

describe('memory overlay and banner', () => {
  it('shows the banner with the ornament only when it is approved', () => {
    render(<MemoryBanner ornamentUrl="/assets/editorial/memory/mem-001-banner.svg" />);
    const banner = screen.getByRole('status');
    expect(banner.textContent).toBe('함께 가꾼 정원이 남아 있어요');
    const art = banner.querySelector('img');
    expect(art?.getAttribute('alt')).toBe('');
    expect(art?.getAttribute('aria-hidden')).toBe('true');
    cleanup();
    render(<MemoryBanner />);
    expect(screen.getByRole('status').querySelector('img')).toBeNull();
  });

  it('the overlay leaves the ornament out when MEM-001 is not approved', () => {
    const { 'MEM-001': _mem, ...withoutMem } = APPROVED_ASSETS;
    const slots = createFakeSlots({ approved: withoutMem });
    const assetUrl = (id: string, file?: string) => slots.assetUrl(id, file);
    const layer = createMemoryLayer(MEMORY_ART, assetUrl);
    const Overlay = createMemoryOverlay(layer, MEMORY_ART, assetUrl);
    render(<Overlay gardenState={MEMORY} />);
    expect(screen.getByRole('status').querySelector('img')).toBeNull();
  });

  it('passes each new state to the layer and tells the watcher', () => {
    const slots = createFakeSlots();
    const assetUrl = (id: string, file?: string) => slots.assetUrl(id, file);
    const layer = createMemoryLayer(MEMORY_ART, assetUrl);
    const seen: string[] = [];
    const Overlay = createMemoryOverlay(layer, MEMORY_ART, assetUrl, (s) => seen.push(s.mode));
    const view = render(<Overlay gardenState={NORMAL} />);
    act(() => view.rerender(<Overlay gardenState={MEMORY} />));
    expect(seen).toEqual(['normal', 'memory']);
    expect(layer.view().banner).toBe(true);
  });
});
