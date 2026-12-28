// The memory-walk album is read-only after the wedding and has no dock shortcut.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  const sheet: SheetRegistration | undefined = slots.sheets[0];
  if (!sheet) throw new Error('U5 registered no album');
  const Body = sheet.component;
  const showSheet = (state: GardenState) =>
    render(<Body gardenState={state} params={{ albumView: true }} close={() => undefined} />);
  return { slots, showSheet, fake };
}

describe('U5 album entry', () => {
  it('has no dock button', () => {
    expect(setUp().slots.dockButtons).toEqual([]);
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
    fireEvent.click(await screen.findByTestId('album-add'));
    expect(await screen.findByTestId('upload-pick')).toBeTruthy();
    view.unmount();
    showSheet(PAUSED);
    expect((await screen.findByTestId('uploads-closed')).textContent).toContain(
      '지금은 사진 올리기가 잠시 닫혀 있어요',
    );
  });

  it('drops the upload part when the open sheet sees the garden become Memory Garden', async () => {
    const { slots } = setUp();
    const Body = slots.sheets[0]?.component;
    if (!Body) throw new Error('no sheet');
    const view = render(<Body gardenState={NORMAL} params={{ albumView: true }} close={() => undefined} />);
    fireEvent.click(await screen.findByTestId('album-add'));
    expect(await screen.findByTestId('upload-pick')).toBeTruthy();
    view.rerender(<Body gardenState={MEMORY} params={{ albumView: true }} close={() => undefined} />);
    expect(screen.queryByTestId('upload-pick')).toBeNull();
    expect(screen.queryByTestId('uploads-closed')).toBeNull();
  });
});
