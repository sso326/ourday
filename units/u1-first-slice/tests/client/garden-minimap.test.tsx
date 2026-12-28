import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { GARDEN_MAP } from '@contracts/garden-map';
import { WORLD_HEIGHT, WORLD_WIDTH } from '@contracts/garden-realtime';
import { GardenMinimap } from '../../client/garden/GardenMinimap';

afterEach(cleanup);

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
      assetUrl={id => `/assets/${id}.png`} destinations={[{ label: '포토존', icon: 'photo', action }]} />);
    const button = screen.getByRole('button', { name: '포토존' });
    expect(button.querySelector('img')?.getAttribute('src')).toBe('/assets/GAR-017.png');
    expect(screen.getByText('포토존', { selector: '.od-minimap-legend span' })).toBeTruthy();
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
