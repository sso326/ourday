import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GARDEN_MAP } from '@contracts/garden-map';
import { WORLD_HEIGHT, WORLD_WIDTH } from '@contracts/garden-realtime';
import { GardenMinimap } from '../../client/garden/GardenMinimap';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('garden minimap', () => {
  it('maps the real entry and updates its marker when the guest moves', () => {
    const { rerender } = render(<GardenMinimap position={GARDEN_MAP.entryPosition} />);
    const marker = screen.getByTestId('minimap-marker');
    expect(parseFloat(marker.style.left)).toBeCloseTo(
      (GARDEN_MAP.entryPosition.x / WORLD_WIDTH) * 100,
    );
    rerender(<GardenMinimap position={{ x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 }} />);
    expect(marker.style.left).toBe('50%');
    expect(marker.style.top).toBe('50%');
  });

  it('shows a distinct approved photo-zone icon and shortcut', async () => {
    const action = () => undefined;
    render(<GardenMinimap position={GARDEN_MAP.entryPosition} room="memory-walk" hasPhotoZone
      assetUrl={(id, file) => `/assets/${id}/${file}`} destinations={[{ label: '포토존', icon: 'photo', action }]} />);
    const button = screen.getByRole('button', { name: '포토존' });
    expect(button.querySelector('img')?.getAttribute('src')).toBe('/assets/UI-003/icon-photo.png');
    expect(screen.getByRole('button', { name: '지도에서 포토존 이동' }).querySelector('img')?.getAttribute('src')).toBe('/assets/UI-005/photo.png');
    expect(screen.getByText('포토존', { selector: '.od-minimap-legend span' })).toBeTruthy();
  });

  it('starts compact on a short landscape phone while keeping the portal accessible', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
    render(<GardenMinimap position={GARDEN_MAP.entryPosition} onPortal={() => {}} portalLabel="산책로 입장" />);
    const toggle = screen.getByRole('button', { name: '웨딩정원 지도' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByTestId('minimap-marker')).toBeTruthy();
    expect(screen.getByRole('button', { name: '산책로 입장' })).toBeTruthy();
    await userEvent.click(toggle);
    expect(screen.getByTestId('minimap-marker')).toBeTruthy();
  });

  it('keeps the fountain as a map icon only and starts compact on portrait phones', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
    const action = vi.fn();
    render(<GardenMinimap position={GARDEN_MAP.entryPosition} room="memory-walk"
      destinations={[{ label: '소원 분수', icon: 'fountain', action }]} />);
    const toggle = screen.getByRole('button', { name: '산책로 지도' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    const icon = screen.getByRole('button', { name: '지도에서 소원 분수 이동' });
    await userEvent.click(icon);
    expect(action).toHaveBeenCalledTimes(1);
    await userEvent.click(toggle);
    expect(screen.queryByRole('button', { name: '소원 분수' })).toBeNull();
    expect(icon).toBeTruthy();
  });

  it('can collapse and reopen without changing the guest location', async () => {
    render(<GardenMinimap position={GARDEN_MAP.entryPosition} />);
    const button = screen.getByRole('button', { name: '웨딩정원 지도' });
    await userEvent.click(button);
    expect(screen.queryByTestId('minimap-marker')).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(button);
    expect(screen.getByTestId('minimap-marker')).toBeDefined();
  });
});
