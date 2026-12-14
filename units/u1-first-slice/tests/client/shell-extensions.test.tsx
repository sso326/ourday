/**
 * GuestAppShell with the C4 extensions in the browser: sheets opened by pieces with
 * params, dock buttons that pieces press, disable and annotate, and icon frames.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SheetProps } from '@contracts/guest-app-slots';
import { GuestAppShell } from '../../client/shell/GuestAppShell';
import { createSlotRegistry, type SlotRegistry } from '../../client/shell/slots';
import { bootWith, GARDEN_STATE } from './fixtures';

afterEach(cleanup);
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

const FLOWERS = { id: 'INT-001', path: 'assets/pixel/interactions/flowers/guest-flowers.png' };

function renderShell(slots: SlotRegistry) {
  render(
    <GuestAppShell slots={slots} boot={bootWith({ assets: [FLOWERS] })} gardenState={GARDEN_STATE}>
      <div data-testid="normal-garden">정원</div>
    </GuestAppShell>,
  );
}

function CardSheet({ params, close }: SheetProps) {
  return (
    <button type="button" data-testid="card-close" onClick={close}>
      {String(params?.['flowerId'])}
    </button>
  );
}

describe('GuestAppShell C4 extensions', () => {
  it('opens a sheet a piece asks for, with its title and params, and closes it', async () => {
    const user = userEvent.setup();
    const slots = createSlotRegistry();
    slots.registerSheet({ id: 'flower-card', title: '꽃 카드', component: CardSheet });
    renderShell(slots);
    act(() => {
      slots.openSheet('flower-card', { flowerId: 'flower-7' });
    });
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('꽃 카드');
    expect(screen.getByTestId('card-close').textContent).toBe('flower-7');
    await user.click(screen.getByTestId('card-close'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(slots.getSnapshot().openSheet).toBeNull();
  });

  it('calls onPress instead of opening a sheet, and a disabled button does nothing', async () => {
    const user = userEvent.setup();
    const slots = createSlotRegistry();
    const onPress = vi.fn();
    slots.registerActionDockButton({
      id: 'flower',
      order: 1,
      label: '꽃 심기',
      icon: 'INT-001',
      opensSheet: 'flower-plant',
      onPress,
      visibleWhen: () => true,
    });
    renderShell(slots);
    await user.click(screen.getByTestId('dock-button-flower'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();

    act(() => {
      slots.updateActionDockButton('flower', { disabled: true, note: '연결되면 심을 수 있어요' });
    });
    const button = screen.getByTestId('dock-button-flower');
    await user.click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    const note = screen.getByTestId('dock-note-flower');
    expect(button.getAttribute('aria-describedby')).toBe(note.id);
    expect(note.textContent).toBe('연결되면 심을 수 있어요');
  });

  it('shows one frame of an approved icon sheet when the button asks for it', () => {
    const slots = createSlotRegistry();
    slots.registerActionDockButton({
      id: 'flower',
      order: 1,
      label: '꽃 심기',
      icon: 'INT-001',
      iconFrame: { index: 2, size: 32 },
      opensSheet: 'flower-plant',
      visibleWhen: () => true,
    });
    renderShell(slots);
    const frame = screen.getByTestId('dock-icon-frame').firstElementChild as HTMLElement;
    expect(frame.style.backgroundPosition).toBe('-64px 0px');
    expect(frame.style.backgroundImage).toContain(FLOWERS.path);
    expect(screen.getByTestId('dock-button-flower').querySelector('img')).toBeNull();
  });

  it('keeps the shell when a sheet piece throws while rendering', () => {
    const slots = createSlotRegistry();
    slots.registerSheet({
      id: 'broken',
      title: '고장',
      component: () => {
        throw new Error('broken sheet');
      },
    });
    renderShell(slots);
    act(() => {
      slots.openSheet('broken');
    });
    expect(screen.getByTestId('normal-garden')).toBeTruthy();
    expect(screen.getByRole('dialog').textContent).toContain('고장');
  });
});
