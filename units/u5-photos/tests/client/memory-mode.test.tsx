// U5 in Memory Garden, read only (U7 functional design BR2.2, BR2.3, [Q3] A; U7 code
// generation plan Step 2 and 5): the dock button stays and reads "사진 보기"; its sheet shows
// the photo collection only, with no upload part and no "지금은 사진 올리기가 잠시 닫혀 있어요". The
// normal garden keeps "사진" and the paused-uploads line as before.
// Written before the implementation.
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { GardenState } from '@contracts/garden-state';
import type { SheetRegistration } from '@contracts/guest-app-slots';
import type { Timers } from '../../client/photo-sheet-store';
import { registerU5GuestPieces } from '../../client/register-guest-pieces';
import { createFakePhotosApi, createFakePrep, photo, type FakePhotosApi } from './fake-api';
import { createFakeSlots } from './fake-slots';

afterEach(cleanup);

const NORMAL = { mode: 'normal', photoUploadsOpen: true } as GardenState;
const PAUSED = { ...NORMAL, photoUploadsOpen: false } as GardenState;
const FESTIVAL = { ...NORMAL, mode: 'festival' } as GardenState;
// Uploads are switched off for good when the garden becomes Memory Garden.
const MEMORY = { ...NORMAL, mode: 'memory', photoUploadsOpen: false } as GardenState;

/** Timers that never fire: the 30 s re-read does not matter here. */
const STILL_TIMERS: Timers = {
  setInterval: () => () => undefined,
  setTimeout: () => () => undefined,
};

function setUp(fake: FakePhotosApi = createFakePhotosApi()) {
  const slots = createFakeSlots();
  const result = registerU5GuestPieces(slots, {
    api: fake.api,
    prep: createFakePrep(),
    timers: STILL_TIMERS,
  });
  if (!result.ok) throw new Error('U5 pieces did not register');
  const button = slots.dockButtons[0];
  const sheet: SheetRegistration | undefined = slots.sheets[0];
  if (!button || !sheet) throw new Error('U5 registered no button or sheet');
  const Body = sheet.component;
  const showSheet = (state: GardenState) =>
    render(<Body gardenState={state} close={() => undefined} />);
  return { slots, button, showSheet, fake };
}

describe('U5 photo button in Memory Garden', () => {
  it('is shown in every mode, Memory Garden included', () => {
    const { button } = setUp();
    for (const state of [NORMAL, PAUSED, FESTIVAL, MEMORY]) {
      expect(button.visibleWhen(state)).toBe(true);
    }
  });

  it('reads "사진 보기" in Memory Garden and "사진" otherwise', () => {
    const { button } = setUp();
    expect(button.label).toBe('사진 올리기');
    expect(button.labelWhen?.(MEMORY)).toBe('사진 보기');
    expect(button.labelWhen?.(NORMAL)).toBe('사진 올리기');
    expect(button.labelWhen?.(FESTIVAL)).toBe('사진 올리기');
    expect(button.labelWhen?.(PAUSED)).toBe('사진 보기');
  });
});

describe('U5 photo sheet in Memory Garden', () => {
  it('shows the approved photos only: no consent, no picking, no "지금은 사진 올리기가 잠시 닫혀 있어요"', async () => {
    const { showSheet } = setUp(createFakePhotosApi({ photos: [photo('p1'), photo('p2')] }));
    showSheet(MEMORY);
    await waitFor(() => expect(screen.getAllByTestId('photo-thumb')).toHaveLength(2));
    expect(screen.getByTestId('photo-grid')).toBeTruthy();
    expect(screen.queryByTestId('upload-consent')).toBeNull();
    expect(screen.queryByTestId('upload-pick')).toBeNull();
    expect(screen.queryByTestId('upload-file')).toBeNull();
    expect(screen.queryByTestId('uploads-closed')).toBeNull();
    expect(screen.queryByText('지금은 사진 올리기가 잠시 닫혀 있어요')).toBeNull();
    expect(screen.queryByText('사진 올리기')).toBeNull();
  });

  it('still says so when the collection is empty', async () => {
    const { showSheet } = setUp();
    showSheet(MEMORY);
    expect((await screen.findByTestId('photos-empty')).textContent).toBe(
      '아직 정원에 걸린 사진이 없어요',
    );
    expect(screen.queryByTestId('uploads-closed')).toBeNull();
  });

  it('leaves the normal garden as it was: the upload part, and the paused line while paused', async () => {
    const { showSheet } = setUp();
    const view = showSheet(NORMAL);
    expect(await screen.findByTestId('upload-pick')).toBeTruthy();
    view.unmount();
    showSheet(PAUSED);
    expect((await screen.findByTestId('uploads-closed')).textContent).toContain(
      '지금은 사진 올리기가 잠시 닫혀 있어요',
    );
  });

  it('drops the upload part when the open sheet sees the garden become Memory Garden', async () => {
    const { button, slots } = setUp();
    expect(button.opensSheet).toBe(slots.sheets[0]?.id);
    const Body = slots.sheets[0]?.component;
    if (!Body) throw new Error('no sheet');
    const view = render(<Body gardenState={NORMAL} close={() => undefined} />);
    expect(await screen.findByTestId('upload-pick')).toBeTruthy();
    view.rerender(<Body gardenState={MEMORY} close={() => undefined} />);
    expect(screen.queryByTestId('upload-pick')).toBeNull();
    expect(screen.queryByTestId('uploads-closed')).toBeNull();
  });
});
