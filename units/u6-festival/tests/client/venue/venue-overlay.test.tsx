// The venue screen (BR3.3 to BR3.7, AC6.3.3): the three screens, the one read on a change
// to normal, catching up a missed notification, keeping the screen on failures, the
// heartbeat every 30 s, and an ended admin session.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { GardenState } from '@contracts/garden-state';
import { createU6VenuePieces } from '../../../client/venue/register-venue-pieces';
import { readVenueBoot } from '../../../client/venue/venue-boot';
import { assetUrlFrom } from '../../../client/asset-url';
import { EMPTY_ART, STAGES_ART } from '../art-slots';
import {
  createFakeVenueApi,
  fail,
  FakeTimers,
  message,
  noShuffle,
  ok,
  pool,
  settle,
  type FakeVenueApi,
} from '../fake-api';
import { createFakeHost, FESTIVAL, MEMORY, NORMAL } from '../fake-slots';
import { createFestivalLayer } from '../../../client/festival-layer';

afterEach(cleanup);

const ENDED = '2027-02-27T05:00:00.000Z';

function setup(api: FakeVenueApi = createFakeVenueApi({ messages: [message('m1', '축하해요')] })) {
  const timers = new FakeTimers();
  const pieces = createU6VenuePieces({
    api: api.api,
    art: EMPTY_ART,
    assets: [],
    timers,
    random: noShuffle,
    reducedMotion: () => false,
  });
  const layer = pieces.layers[0];
  if (!layer?.overlay) throw new Error('no venue overlay');
  const Overlay = layer.overlay;
  const view = render(<Overlay gardenState={NORMAL} />);
  const show = async (state: GardenState) => {
    view.rerender(<Overlay gardenState={state} />);
    await act(settle);
  };
  return { api, timers, pieces, view, show, Overlay };
}

const shown = () => screen.getByTestId('venue-overlay').getAttribute('data-view');

describe('VenueOverlay', () => {
  it('keeps the venue stage fully bloomed after a real end', () => {
    const layer = createFestivalLayer({
      art: STAGES_ART,
      assetUrl: () => '/bloom.png',
      store: null,
      timers: new FakeTimers(),
      reducedMotion: () => false,
      welcomeMemory: null,
      retainFinalArt: true,
    });
    const host = createFakeHost();
    layer.attach(host);
    layer.setGardenState(NORMAL);
    layer.setGardenState(FESTIVAL);
    layer.setGardenState({ ...NORMAL, festivalEndedAt: ENDED });
    expect(host.history.at(-1)?.frame).toBe(2);
    expect(layer.getView().active).toBe(false);
  });

  it('starts on "곧 두 사람의 매화가 핍니다", "와 주셔서 고맙습니다" or the frame', async () => {
    setup();
    await act(settle);
    expect(screen.getByTestId('venue-before').textContent).toBe('곧 두 사람의 매화가 핍니다');
    cleanup();

    // A venue opened after the end: the first state (sessionReady) carries festivalEndedAt.
    const afterEnd = createU6VenuePieces({
      api: createFakeVenueApi().api,
      art: EMPTY_ART,
      assets: [],
      timers: new FakeTimers(),
      random: noShuffle,
      reducedMotion: () => false,
    }).layers[0]?.overlay;
    if (!afterEnd) throw new Error('no overlay');
    const AfterEnd = afterEnd;
    render(<AfterEnd gardenState={{ ...NORMAL, festivalEndedAt: ENDED }} />);
    await act(settle);
    expect(screen.getByTestId('venue-thanks').textContent).toBe('와 주셔서 고맙습니다');
    cleanup();

    const memory = setup();
    await memory.show(MEMORY);
    expect(shown()).toBe('thanks');
    cleanup();

    const festival = setup();
    await festival.show(FESTIVAL);
    expect(screen.getByTestId('frame-message').textContent).toBe('축하해요');
    expect(screen.queryByTestId('frame-pause')).toBeNull();
  });

  it('festival to normal reads once: festivalEndedAt picks thanks, none picks before', async () => {
    const t = setup();
    await t.show(FESTIVAL);
    t.api.answer = () => ok(pool({ mode: 'normal', festivalEndedAt: ENDED }));
    const reads = t.api.frameCalls;
    await t.show({ ...NORMAL, modeChangedAt: '2027-02-27T05:00:00.000Z' });
    expect(t.api.frameCalls).toBe(reads + 1);
    expect(shown()).toBe('thanks');

    await t.show({ ...FESTIVAL, modeChangedAt: '2027-02-27T05:10:00.000Z' });
    expect(shown()).toBe('festival');
    // Ended within the minute: a start cancel, the earlier end stays (thanks).
    await t.show({ ...NORMAL, modeChangedAt: '2027-02-27T05:00:00.000Z' });
    expect(shown()).toBe('thanks');

    cleanup();
    const cancelled = setup();
    await cancelled.show(FESTIVAL);
    cancelled.api.answer = () => ok(pool({ mode: 'normal', festivalEndedAt: null }));
    await cancelled.show({ ...NORMAL, modeChangedAt: '2027-02-27T03:00:30.000Z' });
    expect(shown()).toBe('before');
  });

  it('Memory Garden shows thanks', async () => {
    const t = setup();
    await t.show(FESTIVAL);
    await t.show(MEMORY);
    expect(shown()).toBe('thanks');
  });

  it('a missed start is caught by the 30-second read; a missed end by the round-end read', async () => {
    const t = setup();
    await act(settle);
    t.api.answer = () => ok(pool({ messages: [message('m1', '축하해요')], festivalEndedAt: null }));
    act(() => t.timers.advance(30_000));
    await act(settle);
    expect(shown()).toBe('festival');
    expect(screen.getByTestId('frame-message')).toBeTruthy();

    t.api.answer = () => ok(pool({ mode: 'normal', festivalEndedAt: ENDED }));
    act(() => t.timers.advance(32_000)); // the round of one message ends and reads again
    await act(settle);
    expect(shown()).toBe('thanks');
  });

  it('keeps the last screen when reads fail', async () => {
    const t = setup();
    await t.show(FESTIVAL);
    t.api.answer = () => fail('NETWORK', true);
    act(() => t.timers.advance(64_000));
    await act(settle);
    expect(shown()).toBe('festival');
    expect(screen.getByTestId('frame-message').textContent).toBe('축하해요');
  });

  it('says it is open at once and every 30 s, also before the Festival', async () => {
    const t = setup();
    await act(settle);
    expect(t.api.heartbeats).toBe(1);
    act(() => t.timers.advance(90_000));
    await act(settle);
    expect(t.api.heartbeats).toBe(4);
  });

  it('an ended admin session shows the way back to the login and stops', async () => {
    const api = createFakeVenueApi();
    api.heartbeatAnswer = () => fail('SESSION_EXPIRED');
    const t = setup(api);
    await act(settle);
    expect(screen.getByTestId('venue-locked').textContent).toContain('관리자 로그인이 풀렸어요');
    expect(screen.getByRole('link', { name: '다시 로그인' }).getAttribute('href')).toBe(
      '/admin/venue',
    );
    act(() => t.timers.advance(120_000));
    await act(settle);
    expect(api.heartbeats).toBe(1);
  });

  it('reads the approved assets from the page, and an empty list from a broken page', () => {
    document.body.innerHTML =
      '<script id="ourday-venue" type="application/json">{"assets":[{"id":"FES-001","path":"assets/editorial/festival/fes-001-welcome.svg"}]}</script>';
    expect(readVenueBoot(document).assets.map((a) => a.id)).toEqual(['FES-001']);
    document.body.innerHTML = '<script id="ourday-venue" type="application/json">{oops</script>';
    expect(readVenueBoot(document)).toEqual({ assets: [] });
  });

  it('keeps a folder entry file list, and draws only listed files from it', () => {
    document.body.innerHTML =
      '<script id="ourday-venue" type="application/json">{"assets":[{"id":"GAR-010","path":"assets/pixel/garden/overlays/","files":["plum-petals-falling.png","plum-petals-path.png"]}]}</script>';
    const { assets } = readVenueBoot(document);
    expect(assets).toEqual([
      {
        id: 'GAR-010',
        path: 'assets/pixel/garden/overlays/',
        files: ['plum-petals-falling.png', 'plum-petals-path.png'],
      },
    ]);
    const url = assetUrlFrom(assets);
    expect(url('GAR-010', 'plum-petals-path.png')).toBe(
      '/assets/pixel/garden/overlays/plum-petals-path.png',
    );
    expect(url('GAR-010', 'plum-petals-extra.png')).toBeUndefined();
    expect(url('GAR-010')).toBeUndefined();
  });
});
