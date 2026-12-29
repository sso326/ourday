// US7.1 Memory Garden으로 바꾸기, screen side of the Given/When/Then (stories.md AC7.1.1;
// rules.md BR1.1, BR1.3, BR3.1, BR3.2). Written before the U7 implementation (code generation
// plan Step 12): the garden layer `memory` and its overlay on fake C4 slots.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { GARDEN_MAP } from '@contracts/garden-map';
import { registerU7GuestPieces } from '../../../client/register-guest-pieces';
import { MEMORY_ART } from '../../../client/memory-art-slots';
import { EMPTY_MEMORY_ART } from '../art-slots';
import { createFakeHost, createFakeSlots, FESTIVAL, MEMORY, NORMAL } from '../fake-slots';

afterEach(cleanup);

function setUp(art = MEMORY_ART) {
  const slots = createFakeSlots();
  const registered = registerU7GuestPieces(slots, { art, reload: false });
  if (!registered.ok) throw new Error(registered.error.code);
  const layer = slots.layers.find((l) => l.id === 'memory');
  if (!layer?.overlay) throw new Error('no memory layer overlay');
  const host = createFakeHost();
  layer.attach(host);
  return { slots, layer, host, Overlay: layer.overlay };
}

describe('US7.1 Memory Garden으로 바꾸기 (screen)', () => {
  it('AC7.1.1 Given the page loads in memory, Then the banner "함께 가꾼 정원이 남아 있어요" shows once as a status', () => {
    const { Overlay } = setUp();
    render(<Overlay gardenState={MEMORY} />);
    const banner = screen.getByRole('status');
    expect(banner.textContent).toContain('함께 가꾼 정원이 남아 있어요');
    expect(screen.getAllByText('함께 가꾼 정원이 남아 있어요')).toHaveLength(1);
  });

  it('AC7.1.1 Given a normal garden, When gardenStateChanged brings memory, Then the banner appears and the bloom and path petals are drawn', () => {
    const { Overlay, host } = setUp();
    const view = render(<Overlay gardenState={NORMAL} />);
    expect(screen.queryByText('함께 가꾼 정원이 남아 있어요')).toBeNull();
    expect(host.drawn.size).toBe(0);
    act(() => view.rerender(<Overlay gardenState={MEMORY} />));
    expect(screen.getByText('함께 가꾼 정원이 남아 있어요')).toBeTruthy();
    expect(host.drawn.get('bloom')?.asset).toBe('GAR-009');
    expect([...host.drawn.values()].filter((s) => s.asset === 'GAR-010').length).toBeGreaterThan(0);
  });

  it('AC7.1.1 Given Festival, Then U7 shows no banner and draws nothing (the Festival layer is U6)', () => {
    const { Overlay, host } = setUp();
    render(<Overlay gardenState={FESTIVAL} />);
    expect(screen.queryByText('함께 가꾼 정원이 남아 있어요')).toBeNull();
    expect(host.drawn.size).toBe(0);
  });

  it('AC7.1.1 Given memory, Then U7 adds no write button: its only dock button is 전체 보기', () => {
    const { slots } = setUp();
    expect(slots.dockButtons.map((b) => b.id)).toEqual(['whole-view']);
    expect(slots.dockButtons[0]?.label).toBe('전체 보기');
  });

  it('BR3.1 Given memory, Then the bride and groom stand still on both sides of the plum tree, and leave with the mode', () => {
    const { Overlay, host } = setUp();
    const view = render(<Overlay gardenState={MEMORY} />);
    const trunk = GARDEN_MAP.plumTrunk;
    expect(host.drawn.get('bride')).toMatchObject({
      asset: 'CHR-008',
      frame: 0,
      tile: { x: trunk.x - 1, y: trunk.y + 1 },
    });
    expect(host.drawn.get('groom')).toMatchObject({
      asset: 'CHR-009',
      frame: 0,
      tile: { x: trunk.x + 1, y: trunk.y + 1 },
    });
    act(() => view.rerender(<Overlay gardenState={NORMAL} />));
    expect(host.drawn.size).toBe(0);
  });

  it('BR3.2 Given no usable picture, Then memory shows the text banner only and draws nothing', () => {
    const { Overlay, host } = setUp(EMPTY_MEMORY_ART);
    render(<Overlay gardenState={MEMORY} />);
    const banner = screen.getByRole('status');
    expect(banner.textContent).toContain('함께 가꾼 정원이 남아 있어요');
    expect(banner.textContent).toContain('2027.02.27');
    expect(banner.querySelector('img')).toBeNull();
    expect(host.drawn.size).toBe(0);
  });
});
