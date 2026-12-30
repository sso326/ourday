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
  expect(screen.getByTestId('venue-thanks')).toBeTruthy();
  advance(5200);
  expect(screen.getByText('함께 가꾼 정원이 남아 있어요')).toBeTruthy();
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
