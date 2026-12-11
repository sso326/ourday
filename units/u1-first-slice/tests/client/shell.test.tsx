import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { SheetProps } from '@contracts/guest-app-slots';
import { GuestAppShell } from '../../client/shell/GuestAppShell';
import { createSlotRegistry } from '../../client/shell/slots';
import { bootWith, GARDEN_STATE } from './fixtures';

afterEach(cleanup);

function renderShell(slots = createSlotRegistry(), gardenState = GARDEN_STATE) {
  render(
    <GuestAppShell slots={slots} boot={bootWith()} gardenState={gardenState}>
      <div data-testid="normal-garden">정원</div>
    </GuestAppShell>,
  );
  return slots;
}

function TestSheet({ close }: SheetProps) {
  return (
    <button type="button" data-testid="sheet-inner" onClick={close}>
      확인
    </button>
  );
}

describe('GuestAppShell (C4 slots)', () => {
  it('renders the normal garden with every slot empty', () => {
    renderShell();
    expect(screen.getByTestId('normal-garden')).toBeTruthy();
    expect(screen.queryByTestId('action-dock')).toBeNull();
    expect(screen.queryByTestId('top-buttons')).toBeNull();
    expect(screen.queryByTestId('status-chip')).toBeNull();
  });

  it('hides the action dock when no button is visible for the state, and survives a throwing slot', () => {
    const slots = createSlotRegistry();
    slots.registerActionDockButton({
      id: 'flower',
      order: 1,
      label: '꽃 심기',
      icon: 'UI-999',
      opensSheet: 'flower-sheet',
      visibleWhen: (s) => s.mode === 'festival',
    });
    slots.registerActionDockButton({
      id: 'broken',
      order: 2,
      label: '고장',
      icon: 'UI-999',
      opensSheet: 'x',
      visibleWhen: () => {
        throw new Error('broken piece');
      },
    });
    renderShell(slots);
    expect(screen.queryByTestId('action-dock')).toBeNull();
  });

  it('opens a registered sheet as a dialog; Escape closes it and focus returns', async () => {
    const user = userEvent.setup();
    const slots = createSlotRegistry();
    slots.registerSheet({ id: 'flower-sheet', component: TestSheet });
    slots.registerActionDockButton({
      id: 'flower',
      order: 1,
      label: '꽃 심기',
      icon: 'UI-999',
      opensSheet: 'flower-sheet',
      visibleWhen: () => true,
    });
    renderShell(slots);

    const opener = screen.getByTestId('dock-button-flower');
    expect(opener.querySelector('img')).toBeNull(); // unapproved icon id: no picture
    await user.click(opener);
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.contains(document.activeElement)).toBe(true);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('keeps Tab inside the open sheet', async () => {
    const user = userEvent.setup();
    const slots = createSlotRegistry();
    slots.registerSheet({ id: 's', component: TestSheet });
    slots.registerTopButton({ id: 'info', order: 1, label: '내 정보', opensSheet: 's' });
    renderShell(slots);
    await user.click(screen.getByTestId('top-button-info'));
    const dialog = screen.getByRole('dialog');
    for (let i = 0; i < 4; i += 1) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
  });

  it('shows a registered mode screen for its mode (BR8.1: otherwise the normal garden)', () => {
    const slots = createSlotRegistry();
    slots.registerModeScreen({
      mode: 'festival',
      component: () => <div data-testid="festival">축제</div>,
    });
    renderShell(slots, { ...GARDEN_STATE, mode: 'festival' });
    expect(screen.getByTestId('festival')).toBeTruthy();
    expect(screen.queryByTestId('normal-garden')).toBeNull();
  });

  it('refuses duplicate ids and shows a Korean status chip when not connected', () => {
    const slots = createSlotRegistry();
    expect(slots.registerSheet({ id: 'a', component: TestSheet }).ok).toBe(true);
    expect(slots.registerSheet({ id: 'a', component: TestSheet })).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE_ID' },
    });
    renderShell(slots);
    act(() => slots.setStatusChip('reconnecting'));
    expect(screen.getByTestId('status-chip').textContent).toBe('다시 연결하는 중');
    act(() => slots.setStatusChip('connected'));
    expect(screen.queryByTestId('status-chip')).toBeNull();
  });
});
