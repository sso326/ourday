// The guest Festival layer (BR2.1 to BR2.6, AC6.2.1, AC6.1.3): chip and welcome once, then
// the frame, all gone when the Festival ends; the art from the slot table only (empty table:
// usual garden and Paper cards; the real table: the approved Batch 04 pictures).
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { GARDEN_MAP } from '@contracts/garden-map';
import type { GardenOverlayProps } from '@contracts/guest-app-slots';
import {
  FESTIVAL_ART,
  pathPetalTiles,
  type FestivalArtSlots,
} from '../../client/festival-art-slots';
import { registerU6GuestPieces } from '../../client/register-guest-pieces';
import { EMPTY_ART, FULL_ONLY_ART } from './art-slots';
import { createFakeFestivalApi, FakeTimers, message, noShuffle, photo, settle } from './fake-api';
import { createFakeHost, createFakeSlots, FESTIVAL, MEMORY, NORMAL } from './fake-slots';

afterEach(cleanup);

function setup(
  options: { art?: FestivalArtSlots; reducedMotion?: boolean; welcomed?: string | null } = {},
) {
  const slots = createFakeSlots();
  const timers = new FakeTimers();
  const api = createFakeFestivalApi({
    messages: [message('m1', '행복하세요')],
    photos: [photo('p1')],
  });
  let welcomed = options.welcomed ?? null;
  registerU6GuestPieces(slots, {
    api: api.api,
    art: options.art ?? EMPTY_ART,
    timers,
    random: noShuffle,
    reducedMotion: () => options.reducedMotion ?? false,
    welcomeMemory: { get: () => welcomed, set: (v) => (welcomed = v) },
  });
  const layer = slots.layers[0];
  if (!layer?.overlay) throw new Error('no layer');
  const host = createFakeHost();
  layer.attach(host);
  const Overlay: ComponentType<GardenOverlayProps> = layer.overlay;
  return { slots, layer, host, timers, api, Overlay, welcomed: () => welcomed };
}

async function startFestival(t: ReturnType<typeof setup>) {
  const view = render(<t.Overlay gardenState={NORMAL} />);
  view.rerender(<t.Overlay gardenState={FESTIVAL} />);
  await act(settle);
  return view;
}

describe('FestivalLayer', () => {
  it('draws nothing in normal mode or in Memory Garden', async () => {
    const t = setup({ art: FESTIVAL_ART });
    const view = render(<t.Overlay gardenState={NORMAL} />);
    expect(screen.queryByTestId('festival-overlay')).toBeNull();
    view.rerender(<t.Overlay gardenState={MEMORY} />);
    await act(settle);
    expect(screen.queryByTestId('festival-overlay')).toBeNull();
    expect(t.host.drawn.size).toBe(0);
    expect(t.api.calls).toBe(0);
  });

  it('welcome folds on tap, then the frame plays; the welcome shows once per Festival start', async () => {
    const t = setup();
    await startFestival(t);
    expect(t.welcomed()).toBe(FESTIVAL.modeChangedAt);
    fireEvent.click(screen.getByTestId('festival-welcome'));
    expect(screen.queryByTestId('festival-welcome')).toBeNull();
    expect(screen.getByTestId('frame-message').textContent).toBe('행복하세요');
    cleanup();

    const again = setup({ welcomed: FESTIVAL.modeChangedAt });
    await startFestival(again);
    expect(screen.queryByTestId('festival-welcome')).toBeNull();
    expect(screen.getByTestId('celebration-frame')).toBeTruthy();
  });

  it('ending the Festival takes the chip, the frame and the art away', async () => {
    const t = setup({ art: FESTIVAL_ART, welcomed: FESTIVAL.modeChangedAt });
    const view = await startFestival(t);
    expect(t.host.drawn.size).toBeGreaterThan(0);
    view.rerender(
      <t.Overlay gardenState={{ ...NORMAL, festivalEndedAt: '2027-02-27T05:00:00.000Z' }} />,
    );
    await act(settle);
    expect(screen.queryByTestId('festival-overlay')).toBeNull();
    expect(t.host.drawn.size).toBe(0);
    expect(t.host.clears).toBe(1);
  });

  it('with the empty slot table: no bloom, no couple, no petals, Paper cards', async () => {
    const t = setup({ welcomed: FESTIVAL.modeChangedAt });
    await startFestival(t);
    expect(t.host.history).toEqual([]);
    expect(screen.queryByTestId('festival-petals')).toBeNull();
    expect(screen.getByTestId('celebration-frame').getAttribute('data-art')).toBe('paper');
    cleanup();
    const w = setup();
    await startFestival(w);
    expect(screen.getByTestId('festival-welcome').getAttribute('data-art')).toBe('paper');
  });

  it('with the approved Batch 04 table: the bloom scene, the couple, petals and FES cards', async () => {
    const t = setup({ art: FESTIVAL_ART });
    await startFestival(t);
    expect(screen.getByTestId('festival-welcome').getAttribute('data-art')).toBe('fes');
    expect(screen.getByTestId('festival-petals')).toBeTruthy();
    act(() => t.timers.advance(5_000));
    const bloom = t.host.history.filter((s) => s.key === 'bloom');
    expect(bloom.map((s) => [s.asset, s.frame])).toEqual([
      ['GAR-009', 0],
      ['GAR-009', 1],
      ['GAR-009', 2],
    ]);
    // On the shared map's plum trunk (M), so the bloom covers GAR-008.
    expect(bloom[0]?.tile).toEqual(GARDEN_MAP.plumTrunk);
    expect(GARDEN_MAP.plumTrunk).toEqual({ x: 17, y: 9 });
    expect(t.host.drawn.get('bride')).toMatchObject({ asset: 'CHR-008', tile: { x: 16, y: 10 } });
    expect(t.host.drawn.get('groom')).toMatchObject({ asset: 'CHR-009', tile: { x: 18, y: 10 } });
    expect(screen.getByTestId('celebration-frame').getAttribute('data-art')).toBe('fes');
  });

  it('lays GAR-010 path petals on the path tiles with the C4 file value, and takes them away at the end', async () => {
    const t = setup({ art: FESTIVAL_ART, welcomed: FESTIVAL.modeChangedAt });
    const view = await startFestival(t);
    const petals = [...t.host.drawn.values()].filter((s) => s.key.startsWith('petals:'));
    expect(petals.length).toBe(pathPetalTiles().length);
    expect(petals.length).toBeGreaterThan(50);
    for (const sprite of petals) {
      expect(sprite).toMatchObject({ asset: 'GAR-010', file: 'plum-petals-path.png' });
      expect(GARDEN_MAP.rows[sprite.tile.y]?.[sprite.tile.x]).toBe('=');
      expect(sprite.frame).toBeGreaterThanOrEqual(0);
      expect(sprite.frame).toBeLessThan(4);
    }
    // Tiles hidden behind tall sprites get none.
    const covered = new Set(GARDEN_MAP.coveredTiles.map((c) => `${c.x}-${c.y}`));
    expect(petals.some((s) => covered.has(`${s.tile.x}-${s.tile.y}`))).toBe(false);

    view.rerender(
      <t.Overlay gardenState={{ ...NORMAL, festivalEndedAt: '2027-02-27T05:00:00.000Z' }} />,
    );
    await act(settle);
    expect([...t.host.drawn.keys()].filter((k) => k.startsWith('petals:'))).toEqual([]);
  });

  it('a path petal slot that is empty, or not a 32 px sheet, lays no petals', async () => {
    const empty = setup({
      art: { ...FESTIVAL_ART, pathPetals: null },
      welcomed: FESTIVAL.modeChangedAt,
    });
    await startFestival(empty);
    expect(empty.host.history.some((s) => s.key.startsWith('petals:'))).toBe(false);
    cleanup();
    const wrongSize = setup({
      art: {
        ...FESTIVAL_ART,
        pathPetals: { asset: 'GAR-010', file: 'plum-petals-path.png', frameSize: 16, frames: 4 },
      },
      welcomed: FESTIVAL.modeChangedAt,
    });
    await startFestival(wrongSize);
    expect(wrongSize.host.history.some((s) => s.key.startsWith('petals:'))).toBe(false);
  });

  it('a screen that opens during the Festival gets the full bloom at once, no scene', async () => {
    const t = setup({ art: FESTIVAL_ART });
    render(<t.Overlay gardenState={FESTIVAL} />);
    await act(settle);
    expect(t.host.history.filter((s) => s.key === 'bloom').map((s) => s.frame)).toEqual([2]);
  });

  it('only the full bloom approved: no scene, the full bloom at once', async () => {
    const t = setup({ art: FULL_ONLY_ART });
    await startFestival(t);
    act(() => t.timers.advance(5_000));
    expect(t.host.history.map((s) => [s.asset, s.frame])).toEqual([['GAR-008', 0]]);
  });

  it('a garden view that is built again redraws the full bloom', async () => {
    const t = setup({ art: FESTIVAL_ART });
    await startFestival(t);
    act(() => t.timers.advance(5_000));
    t.layer.detach?.();
    const rebuilt = createFakeHost();
    t.layer.attach(rebuilt);
    expect(rebuilt.drawn.get('bloom')).toMatchObject({ asset: 'GAR-009', frame: 2 });
  });

  it('the frame says "축하 액자" and the turn, and pause turns into "다시 보기"', async () => {
    const t = setup({ welcomed: FESTIVAL.modeChangedAt });
    await startFestival(t);
    const frame = screen.getByRole('region', { name: '축하 액자' });
    expect(frame).toBeTruthy();
    expect(screen.getByTestId('frame-position').textContent).toBe('1 / 2');
    fireEvent.click(screen.getByTestId('frame-pause'));
    expect(screen.getByTestId('frame-pause').textContent).toBe('다시 보기');
    act(() => t.timers.advance(20_000));
    expect(screen.getByTestId('frame-position').textContent).toBe('1 / 2');
  });
});
