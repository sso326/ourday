/**
 * C4 contract change for U7 (U7 functional design BR2.2, code generation plan Step 2-3):
 * ActionDockButtonRegistration.labelWhen(state) names a dock button by the garden state, so
 * U5's "사진" reads "사진 보기" in Memory Garden. The shell picks the label in this order:
 * the label the piece set with updateActionDockButton, then labelWhen(state), then the label
 * it registered. A labelWhen that throws falls back to the registered label.
 *
 * The plan names tests/contracts/c4-label-when.test.tsx; it lives under tests/client because
 * vitest.config.ts runs .tsx and screen tests only there (jsdom), like c4-icon-optional.
 * Written before the implementation.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { GardenState } from '@contracts/garden-state';
import type { ActionDockButtonRegistration } from '@contracts/guest-app-slots';
import { GuestAppShell } from '../../client/shell/GuestAppShell';
import { createSlotRegistry, type SlotRegistry } from '../../client/shell/slots';
import { bootWith, GARDEN_STATE } from './fixtures';

afterEach(cleanup);
afterEach(() => vi.restoreAllMocks());

const MEMORY: GardenState = { ...GARDEN_STATE, mode: 'memory' };

const PHOTOS: ActionDockButtonRegistration = {
  id: 'photos',
  order: 50,
  label: '사진',
  opensSheet: 'photos-sheet',
  visibleWhen: () => true,
  labelWhen: (state) => (state.mode === 'memory' ? '사진 보기' : '사진'),
};

function renderShell(slots: SlotRegistry, gardenState: GardenState) {
  const view = (state: GardenState) => (
    <GuestAppShell slots={slots} boot={bootWith()} gardenState={state}>
      <div data-testid="normal-garden">정원</div>
    </GuestAppShell>
  );
  const utils = render(view(gardenState));
  return { rerender: (state: GardenState) => utils.rerender(view(state)) };
}

const labelOf = (id: string) => screen.getByTestId(`dock-button-${id}`).textContent;

describe('C4 ActionDockButtonRegistration.labelWhen', () => {
  it('is an optional function of the garden state that returns the label', () => {
    expectTypeOf<NonNullable<ActionDockButtonRegistration['labelWhen']>>().toEqualTypeOf<
      (state: GardenState) => string
    >();
    const slots = createSlotRegistry();
    const { labelWhen: _labelWhen, ...withoutLabelWhen } = PHOTOS;
    expect(slots.registerActionDockButton(withoutLabelWhen).ok).toBe(true);
  });

  it('names the button by the state: "사진" in the normal garden, "사진 보기" in Memory Garden', () => {
    const slots = createSlotRegistry();
    slots.registerActionDockButton(PHOTOS);
    renderShell(slots, MEMORY);
    expect(labelOf('photos')).toBe('사진 보기');
    cleanup();
    renderShell(slots, GARDEN_STATE);
    expect(labelOf('photos')).toBe('사진');
  });

  it('draws the label again when the mode changes', () => {
    const slots = createSlotRegistry();
    slots.registerActionDockButton(PHOTOS);
    const view = renderShell(slots, GARDEN_STATE);
    expect(labelOf('photos')).toBe('사진');
    view.rerender(MEMORY);
    expect(labelOf('photos')).toBe('사진 보기');
    view.rerender(GARDEN_STATE);
    expect(labelOf('photos')).toBe('사진');
  });

  it('a label set with updateActionDockButton comes before labelWhen', () => {
    const slots = createSlotRegistry();
    slots.registerActionDockButton(PHOTOS);
    renderShell(slots, MEMORY);
    act(() => {
      slots.updateActionDockButton('photos', { label: '사진 모음' });
    });
    expect(labelOf('photos')).toBe('사진 모음');
  });

  it('without labelWhen the registered label is shown, as before', () => {
    const slots = createSlotRegistry();
    const { labelWhen: _labelWhen, ...withoutLabelWhen } = PHOTOS;
    slots.registerActionDockButton(withoutLabelWhen);
    renderShell(slots, MEMORY);
    expect(labelOf('photos')).toBe('사진');
  });

  it('a labelWhen that throws falls back to the registered label and is logged; the app stays', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const slots = createSlotRegistry();
    slots.registerActionDockButton({
      ...PHOTOS,
      labelWhen: () => {
        throw new Error('broken piece');
      },
    });
    renderShell(slots, MEMORY);
    expect(labelOf('photos')).toBe('사진');
    expect(screen.getByTestId('normal-garden')).toBeTruthy();
    expect(logged).toHaveBeenCalled();
  });

  it('the sheet it opens is titled with the label the guest saw', async () => {
    const user = userEvent.setup();
    const slots = createSlotRegistry();
    slots.registerActionDockButton(PHOTOS);
    slots.registerSheet({
      id: 'photos-sheet',
      component: () => <p data-testid="photos-body">사진 모음</p>,
    });
    renderShell(slots, MEMORY);
    await user.click(screen.getByTestId('dock-button-photos'));
    expect(screen.getByRole('dialog').textContent).toContain('사진 보기');
  });
});
