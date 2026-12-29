/**
 * GuestAppShell with a dock button registered without an icon (C4 change for U5,
 * U5 functional design [Q4] C, BR7.1): the label is drawn alone, no asset URL is looked
 * up for it, and it still opens its sheet. Buttons with an icon (U4 flowers) look as
 * before. The 44px touch target is checked in tests/contracts/c4-icon-optional.test.ts.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ActionDockButtonRegistration } from '@contracts/guest-app-slots';
import * as boot from '../../client/boot';
import { GuestAppShell } from '../../client/shell/GuestAppShell';
import { createSlotRegistry, type SlotRegistry } from '../../client/shell/slots';
import { bootWith, GARDEN_STATE } from './fixtures';

vi.mock('../../client/boot', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../client/boot')>();
  return { ...actual, approvedAssetUrl: vi.fn(actual.approvedAssetUrl) };
});

afterEach(cleanup);
afterEach(() => vi.mocked(boot.approvedAssetUrl).mockClear());

const FLOWERS = { id: 'INT-001', path: 'assets/pixel/interactions/flowers/guest-flowers.png' };
const ACTIONS = { id: 'UI-003', path: 'assets/actions/', files: ['icon-flower-browse.png'] };
const ARCH = { id: 'GAR-007', path: 'assets/pixel/garden/landmarks/wedding-arch.png' };

const PHOTOS_BUTTON: ActionDockButtonRegistration = {
  id: 'photos',
  order: 2,
  label: '사진',
  opensSheet: 'photos-sheet',
  visibleWhen: () => true,
};

function renderShell(slots: SlotRegistry) {
  render(
    <GuestAppShell
      slots={slots}
      boot={bootWith({ assets: [FLOWERS, ARCH, ACTIONS] })}
      gardenState={GARDEN_STATE}
    >
      <div data-testid="normal-garden">정원</div>
    </GuestAppShell>,
  );
}

describe('GuestAppShell dock button without an icon', () => {
  it('registers a dock button that has no icon', () => {
    const slots = createSlotRegistry();
    expect(slots.registerActionDockButton(PHOTOS_BUTTON)).toEqual({ ok: true, value: undefined });
    expect(slots.getSnapshot().actionDockButtons.map((b) => b.id)).toEqual(['photos']);
  });

  it('draws the label only: no picture and no asset lookup for that button', () => {
    const slots = createSlotRegistry();
    slots.registerActionDockButton(PHOTOS_BUTTON);
    renderShell(slots);

    const button = screen.getByTestId('dock-button-photos');
    expect(button.textContent).toBe('사진');
    expect(button.querySelector('img')).toBeNull();
    expect(button.querySelector('[data-testid="dock-icon-frame"]')).toBeNull();
    expect(boot.approvedAssetUrl).not.toHaveBeenCalled();
  });

  it('opens its sheet when pressed, titled with its label', async () => {
    const user = userEvent.setup();
    const slots = createSlotRegistry();
    slots.registerActionDockButton(PHOTOS_BUTTON);
    slots.registerSheet({
      id: 'photos-sheet',
      component: () => <p data-testid="photos-body">사진 모음</p>,
    });
    renderShell(slots);

    await user.click(screen.getByTestId('dock-button-photos'));
    expect(screen.getByRole('dialog').textContent).toContain('사진');
    expect(screen.getByTestId('photos-body')).toBeTruthy();
  });

  it('keeps showing the picture of a button that has an icon (U4 flower frame, plain icon)', () => {
    const slots = createSlotRegistry();
    slots.registerActionDockButton({
      id: 'flower',
      order: 1,
      label: '꽃 심기',
      icon: 'INT-001',
      iconFrame: { index: 0, size: 32 },
      opensSheet: 'flower-plant',
      visibleWhen: () => true,
    });
    slots.registerActionDockButton({ ...PHOTOS_BUTTON, id: 'arch', icon: 'GAR-007' });
    slots.registerActionDockButton(PHOTOS_BUTTON);
    renderShell(slots);

    const flower = screen.getByTestId('dock-button-flower');
    expect(flower.querySelector('[data-testid="dock-icon-frame"]')).not.toBeNull();
    const arch = screen.getByTestId('dock-button-arch');
    expect(arch.querySelector('img')?.getAttribute('src')).toBe(`/${ARCH.path}`);
    expect(screen.getByTestId('dock-button-photos').querySelector('img')).toBeNull();
    expect(
      vi
        .mocked(boot.approvedAssetUrl)
        .mock.calls.map((call) => call[1])
        .sort(),
    ).toEqual(['GAR-007', 'INT-001']);
  });

  it('renders only a listed file from an approved folder icon', () => {
    const slots = createSlotRegistry();
    slots.registerActionDockButton({ ...PHOTOS_BUTTON, id: 'listed', icon: 'UI-003', iconFile: 'icon-flower-browse.png' });
    slots.registerActionDockButton({ ...PHOTOS_BUTTON, id: 'unlisted', icon: 'UI-003', iconFile: '../private.png' });
    renderShell(slots);
    expect(screen.getByTestId('dock-button-listed').querySelector('img')?.getAttribute('src')).toBe('/assets/actions/icon-flower-browse.png');
    expect(screen.getByTestId('dock-button-unlisted').querySelector('img')).toBeNull();
  });

  it('lets its piece rename and disable a label-only button', () => {
    const slots = createSlotRegistry();
    slots.registerActionDockButton(PHOTOS_BUTTON);
    renderShell(slots);
    act(() => {
      slots.updateActionDockButton('photos', { label: '사진 보기', disabled: true });
    });
    const button = screen.getByTestId('dock-button-photos');
    expect(button.textContent).toBe('사진 보기');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.querySelector('img')).toBeNull();
  });

  it('hides a label-only button whose visibleWhen says no (memory mode)', () => {
    const slots = createSlotRegistry();
    slots.registerActionDockButton({
      ...PHOTOS_BUTTON,
      visibleWhen: (state) => state.mode !== 'memory',
    });
    render(
      <GuestAppShell
        slots={slots}
        boot={bootWith()}
        gardenState={{ ...GARDEN_STATE, mode: 'memory' }}
      >
        <div>정원</div>
      </GuestAppShell>,
    );
    expect(screen.queryByTestId('dock-button-photos')).toBeNull();
  });
});
