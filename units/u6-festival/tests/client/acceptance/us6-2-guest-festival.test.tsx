// US6.2 하객 Festival 화면, screen side of the Given/When/Then (stories.md AC6.2.1, AC6.2.3,
// AC6.2.4). The guest app's garden layer is driven with a fake C4 host and a fake API.
import { act, cleanup, render, screen } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { GardenOverlayProps } from '@contracts/guest-app-slots';
import { registerU6GuestPieces } from '../../../client/register-guest-pieces';
import { EMPTY_ART, STAGES_ART } from '../art-slots';
import {
  createFakeFestivalApi,
  FakeTimers,
  message,
  noShuffle,
  settle,
  type FakeFestivalApi,
} from '../fake-api';
import { createFakeHost, createFakeSlots, FESTIVAL, NORMAL } from '../fake-slots';

afterEach(cleanup);

function setup(
  options: { reducedMotion?: boolean; api?: FakeFestivalApi; art?: typeof EMPTY_ART } = {},
) {
  const slots = createFakeSlots();
  const timers = new FakeTimers();
  const api = options.api ?? createFakeFestivalApi({ messages: [message('m1', '행복하세요')] });
  const registered = registerU6GuestPieces(slots, {
    api: api.api,
    art: options.art ?? EMPTY_ART,
    timers,
    random: noShuffle,
    reducedMotion: () => options.reducedMotion ?? false,
    welcomeMemory: { get: () => null, set: () => undefined },
  });
  if (!registered.ok) throw new Error(registered.error.code);
  const layer = slots.layers[0];
  if (!layer?.overlay) throw new Error('no overlay');
  const host = createFakeHost();
  layer.attach(host);
  const Overlay: ComponentType<GardenOverlayProps> = layer.overlay;
  return { Overlay, host, timers, api };
}

describe('US6.2 하객 Festival 화면 (screen)', () => {
  it('AC6.2.1 Given a guest in the garden, When the mode becomes festival, Then the welcome shows first and the frame follows', async () => {
    const { Overlay, timers } = setup();
    const view = render(<Overlay gardenState={NORMAL} />);
    expect(screen.queryByTestId('festival-chip')).toBeNull();
    view.rerender(<Overlay gardenState={FESTIVAL} />);
    await act(settle);
    expect(screen.getByTestId('festival-chip').textContent).toContain('Festival 진행 중');
    expect(screen.getByTestId('festival-welcome').textContent).toContain(
      '지금 두 사람의 매화가 피었어요',
    );
    expect(screen.queryByTestId('celebration-frame')).toBeNull();
    act(() => timers.advance(5_000));
    expect(screen.queryByTestId('festival-welcome')).toBeNull();
    expect(screen.getByTestId('frame-message').textContent).toBe('행복하세요');
  });

  it('AC6.2.3 Given reduced motion, When the Festival starts, Then there is no bloom scene, no falling petals and no turn animation', async () => {
    const { Overlay, host, timers } = setup({ reducedMotion: true, art: STAGES_ART });
    const view = render(<Overlay gardenState={NORMAL} />);
    view.rerender(<Overlay gardenState={FESTIVAL} />);
    await act(settle);
    act(() => timers.advance(5_000));
    expect(host.history.map((s) => s.frame)).toEqual([2]);
    expect(screen.queryByTestId('festival-petals')).toBeNull();
    expect(screen.getByTestId('celebration-frame').getAttribute('data-motion')).toBe('none');
  });

  it('AC6.2.4 Given nothing to show, When the Festival is on, Then no empty frame is drawn (the chip only)', async () => {
    const api = createFakeFestivalApi({ messages: [], photos: [] });
    const { Overlay, timers } = setup({ api });
    render(<Overlay gardenState={FESTIVAL} />);
    await act(settle);
    act(() => timers.advance(5_000));
    expect(screen.getByTestId('festival-chip')).toBeTruthy();
    expect(screen.queryByTestId('celebration-frame')).toBeNull();
  });
});
