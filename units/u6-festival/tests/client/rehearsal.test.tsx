import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { isRehearsal } from '../../client/rehearsal';
import { createU6VenuePieces } from '../../client/venue/register-venue-pieces';
import { createFakeHost, NORMAL } from './fake-slots';
import { createFakeVenueApi } from './fake-api';
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  history.replaceState(null, '', '/');
});
it('never enables rehearsal on production', () => {
  expect(isRehearsal({ hostname: 'ourday.fly.dev', search: '?rehearsal=1' })).toBe(false);
  expect(isRehearsal({ hostname: 'ourday-preview.fly.dev', search: '?rehearsal=1' })).toBe(true);
});
it('plays through the ceremony, resets and replays locally without a live heartbeat or frame read', () => {
  vi.useFakeTimers();
  history.replaceState(null, '', '/admin/venue?rehearsal=1');
  const api = createFakeVenueApi();
  const approved = Object.fromEntries(
    ['GAR-009', 'CHR-008', 'CHR-009', 'CHR-011'].map((id) => [id, id + '.png']),
  );
  const pieces = createU6VenuePieces({
    api: api.api,
    assets: Object.entries(approved).map(([id, path]) => ({ id, path })),
    reducedMotion: () => true,
  });
  const layer = pieces.layers[0]!;
  const Overlay = layer.overlay!;
  const host = createFakeHost(approved);
  layer.attach(host);
  render(
    <Overlay
      gardenState={{ ...NORMAL, mode: 'memory' }}
      portrait={(demo) => <span>{demo ? '예시 단체사진' : '실제 단체사진'}</span>}
    />,
  );
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  const advance = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  expect(screen.getByTestId('venue-before')).toBeTruthy();
  click('자동 재생');
  advance(2500);
  expect(host.drawn.has('dance')).toBe(false);
  expect(host.drawn.get('bloom')?.frame).toBe(0);
  advance(700);
  expect(host.drawn.get('bloom')?.frame).toBe(1);
  advance(700);
  expect(host.drawn.get('bloom')?.frame).toBe(2);
  expect(host.drawn.has('dance')).toBe(false);
  advance(350);
  expect(host.drawn.get('dance')?.frame).toBe(1);
  advance(320);
  expect(host.drawn.get('dance')?.frame).toBe(2);
  advance(4130);
  expect(screen.getByTestId('frame-message')).toBeTruthy();
  expect(screen.getByTestId('frame-message').parentElement?.style.backgroundImage).toBe('');
  advance(8500);
  expect(screen.getByRole('button', { name: '단체사진' }).getAttribute('aria-pressed')).toBe(
    'true',
  );
  expect(screen.getByText('예시 단체사진')).toBeTruthy();
  advance(6500);
  expect(screen.getByTestId('venue-finale')).toBeTruthy();
  expect(screen.queryByTestId('frame-message')).toBeNull();
  expect(screen.queryByText('예시 단체사진')).toBeNull();
  advance(8000);
  expect(screen.getByTestId('venue-thanks')).toBeTruthy();
  advance(5200);
  expect(screen.getByText('함께 가꾼 정원이 남아 있어요')).toBeTruthy();
  click('행진 엔딩');
  advance(19999);
  expect(screen.getByTestId('venue-finale')).toBeTruthy();
  advance(1);
  expect(screen.getByTestId('venue-thanks')).toBeTruthy();
  click('처음으로');
  expect(host.drawn.size).toBe(0);
  click('개화와 춤');
  expect(host.drawn.get('bloom')?.frame).toBe(0);
  advance(3000);
  click('축하 액자');
  click('개화와 춤');
  expect(host.drawn.get('bloom')?.frame).toBe(0);
  expect(host.drawn.has('dance')).toBe(false);
  advance(3000);
  click('개화와 춤');
  expect(host.drawn.get('bloom')?.frame).toBe(0);
  click('처음으로');
  advance(30000);
  expect(host.drawn.size).toBe(0);
  expect(api.heartbeats).toBe(0);
  expect(api.frameCalls).toBe(0);
});

it('dispatches only the finale command and unlocks after twenty seconds', async () => {
  const { createModeTab } = await import('../../client/admin/ModeTab');
  const { createFakeAdminApi, serve, summary, status } = await import('./fake-admin');
  const { FakeTimers, ok, settle } = await import('./fake-api');
  const admin = createFakeAdminApi();
  serve(admin, {
    summary: summary(),
    status: status({ festivalEndedAt: '2027-02-27T02:00:00.000Z' }),
  });
  admin.on('POST', '/festival/finale', () => ok({ sent: 3 }));
  const timers = new FakeTimers();
  const ModeTab = createModeTab({ timers });
  render(<ModeTab api={admin.api} onSessionEnded={vi.fn()} />);
  await act(settle);
  fireEvent.click(screen.getByText('행진 엔딩 시작'));
  await act(settle);
  expect(screen.getByText('행진 엔딩 재생 중')).toBeTruthy();
  expect(admin.calls.filter((c) => c.route.startsWith('POST')).map((c) => c.route)).toEqual([
    'POST /festival/finale',
  ]);
  act(() => {
    timers.advance(20000);
  });
  await act(settle);
  expect(screen.getByText('행진 엔딩 시작')).toBeTruthy();
});

it('a guest can react during the exit without a new welcome, portrait or frame', async () => {
  const { registerU6GuestPieces } = await import('../../client/register-guest-pieces');
  const { createFakeSlots } = await import('./fake-slots');
  const slots = createFakeSlots();
  registerU6GuestPieces(slots, { reducedMotion: () => true });
  const Overlay = slots.layers[0]!.overlay!;
  const send = vi.fn();
  const state = { ...NORMAL, festivalEndedAt: '2027-02-27T02:00:00.000Z' };
  const ui = render(<Overlay gardenState={state} finale sendHeart={send} portrait={() => null} />);
  fireEvent.click(screen.getByText(/두 사람에게 하트 보내기/));
  expect(send).toHaveBeenCalledOnce();
  expect(screen.queryByTestId('festival-welcome')).toBeNull();
  expect(screen.queryByText('단체사진')).toBeNull();
  ui.rerender(<Overlay gardenState={state} />);
  expect(screen.queryByTestId('festival-chip')).toBeNull();
});
