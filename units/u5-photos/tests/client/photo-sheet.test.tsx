// G11 photo sheet (W1, W2): consent before picking (AC5.1.1), original checks (AC5.1.2),
// unreadable HEIC, paused uploads (AC5.3.1, AC5.3.3), retry with the same uploadKey
// (AC5.1.4), success clears consent, 30 s reads that stop on close (BR5.5), unchanged URLs
// keep the same picture, empty and failed reads, pending photos only as a count (AC5.2.1).
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { GardenState } from '@contracts/garden-state';
import type { Result } from '@contracts/common';
import type { PreparedPhoto } from '../../client/image-prep';
import { PhotoSheet } from '../../client/PhotoSheet';
import { createPhotoSheetStore, type Timers } from '../../client/photo-sheet-store';
import type { GuestPhotos, UploadAnswer } from '../../client/photos-api';
import { createFakePhotosApi, createFakePrep, deferred, fail, fileOf, ok, photo } from './fake-api';

afterEach(cleanup);

const OPEN = { mode: 'normal', photoUploadsOpen: true } as GardenState;
const PAUSED = { mode: 'normal', photoUploadsOpen: false } as GardenState;
const ICONS = {
  success: '/assets/ui/icons/status-success.svg',
  warning: '/assets/ui/icons/status-warning.svg',
  error: '/assets/ui/icons/status-error.svg',
  restart: '/assets/ui/icons/restart.svg',
};

const textOf = (testId: string) => screen.getByTestId(testId).textContent ?? '';
const isDisabled = (testId: string) => (screen.getByTestId(testId) as HTMLButtonElement).disabled;
const isChecked = (testId: string) => (screen.getByTestId(testId) as HTMLInputElement).checked;
const imgSrc = (el: Element) => el.querySelector('img')?.getAttribute('src');

/** Hand-driven timers: tick(ms) runs what came due. */
function createTimers() {
  let now = 0;
  let id = 0;
  const tasks = new Map<number, { at: number; every: number | null; fn: () => void }>();
  const timers: Timers = {
    setInterval(fn, ms) {
      const key = (id += 1);
      tasks.set(key, { at: now + ms, every: ms, fn });
      return () => void tasks.delete(key);
    },
    setTimeout(fn, ms) {
      const key = (id += 1);
      tasks.set(key, { at: now + ms, every: null, fn });
      return () => void tasks.delete(key);
    },
  };
  return {
    timers,
    pending: () => tasks.size,
    tick(ms: number) {
      now += ms;
      for (const [key, task] of [...tasks]) {
        if (task.at > now) continue;
        if (task.every === null) tasks.delete(key);
        else task.at += task.every;
        task.fn();
      }
    },
  };
}

function setUp(
  options: {
    state?: GardenState;
    collectionOnly?: boolean;
    albumView?: boolean;
    initialAdd?: boolean;
    coverArt?: string;
    prepare?: (file: File) => Result<PreparedPhoto> | Promise<Result<PreparedPhoto>>;
    firstList?: () => Result<GuestPhotos>;
  } = {},
) {
  const fake = createFakePhotosApi();
  if (options.firstList) fake.list = options.firstList;
  const prep = createFakePrep(options.prepare);
  const clock = createTimers();
  let keys = 0;
  const store = createPhotoSheetStore({
    api: fake.api,
    prep,
    timers: clock.timers,
    visibility: null,
    makeUploadKey: () => `upload-key-${(keys += 1)}-abcdefghij`,
  });
  const view = (state: GardenState) => (
    <PhotoSheet store={store} icons={ICONS} {...(options.coverArt ? { coverArt: options.coverArt } : {})} gardenState={state} close={() => undefined} params={{ collectionOnly: options.collectionOnly === true, albumView: options.albumView !== false }} />
  );
  const utils = render(view(options.state ?? OPEN));
  if (options.initialAdd !== false) {
    const add = screen.queryByTestId('album-add');
    if (add) fireEvent.click(add);
  }
  return {
    fake,
    prep,
    clock,
    store,
    rerender: (s: GardenState) => utils.rerender(view(s)),
    unmount: utils.unmount,
  };
}

const consent = () => fireEvent.click(screen.getByTestId('upload-consent'));
const pickFile = (file: File) =>
  fireEvent.change(screen.getByTestId('upload-file'), { target: { files: [file] } });

describe('PhotoSheet (G11)', () => {
  it('the memory walk album also enables uploads while the switch is open', async () => {
    setUp({ albumView: true, initialAdd: false });
    expect(screen.queryByTestId('upload-pick')).toBeNull();
    fireEvent.click(screen.getByTestId('album-add'));
    expect(screen.getByTestId('upload-pick')).toBeTruthy();
    consent();
    expect(isDisabled('upload-pick')).toBe(false);
    expect(screen.getByText('하객 사진')).toBeTruthy();
    await screen.findByTestId('photos-empty');
  });

  it('shows the illustration as decorative album cover without counting it as a guest photo', async () => {
    setUp({ albumView: true, initialAdd: false, coverArt: '/assets/album-cover.png' });
    await screen.findByTestId('photos-empty');
    const cover = screen.getByTestId('photo-sheet').querySelector('.u5-album-cover');
    expect(cover?.getAttribute('src')).toBe('/assets/album-cover.png');
    expect(cover?.getAttribute('alt')).toBe('');
    expect(screen.getByText('0장')).toBeTruthy();
    expect(screen.getByTestId('album-add')).toBeTruthy();
  });

  it('a photo sheet without the album entry is browse-only even when uploads are open', async () => {
    setUp({ albumView: false });
    expect(screen.queryByTestId('album-add')).toBeNull();
    expect(screen.queryByTestId('upload-pick')).toBeNull();
    await screen.findByTestId('photos-empty');
  });

  it('"사진 고르기" cannot be pressed before consent, and can after (AC5.1.1)', () => {
    setUp();
    expect(isDisabled('upload-pick')).toBe(true);
    expect(screen.getByText('동의해 주시면 올릴 수 있어요')).toBeTruthy();
    consent();
    expect(isDisabled('upload-pick')).toBe(false);
    expect(screen.getByText('이 사진을 정원에 올리는 데 동의해요')).toBeTruthy();
    expect((screen.getByTestId('upload-file') as HTMLInputElement).accept).toBe('image/*');
  });

  it('a file over 10 MB or of another format is not sent; the notice shows with the warning icon (AC5.1.2)', async () => {
    const { fake } = setUp();
    consent();
    pickFile(fileOf('big.jpg', 'image/jpeg', 10 * 1024 * 1024 + 1));
    await screen.findByText('10MB가 넘는 사진이에요. 다른 사진을 골라 주세요');
    pickFile(fileOf('anim.gif', 'image/gif'));
    await screen.findByText('JPG, PNG, HEIC 사진만 올릴 수 있어요');
    expect(fake.uploads).toEqual([]);
    expect(imgSrc(screen.getByTestId('upload-notice'))).toBe(ICONS.warning);
  });

  it('a HEIC the browser cannot read is not sent and asks for another photo', async () => {
    const { fake } = setUp({ prepare: () => fail('UNREADABLE') });
    consent();
    pickFile(fileOf('IMG_0001.HEIC', 'image/heic'));
    await screen.findByText('이 브라우저에서는 이 사진을 올릴 수 없어요. 다른 사진을 골라 주세요');
    expect(fake.uploads).toEqual([]);
  });

  it('shows "지금은 사진 올리기가 잠시 닫혀 있어요" while paused and the upload part again when opened (AC5.3.1, AC5.3.3)', () => {
    const { rerender } = setUp({ state: PAUSED });
    expect(textOf('uploads-closed')).toContain('지금은 사진 올리기가 잠시 닫혀 있어요');
    expect(screen.queryByTestId('upload-pick')).toBeNull();
    rerender(OPEN);
    fireEvent.click(screen.getByTestId('album-add'));
    expect(screen.getByTestId('upload-pick')).toBeTruthy();
    rerender(PAUSED);
    expect(screen.getByTestId('uploads-closed')).toBeTruthy();
  });

  it('shows progress, and after a failure "다시 시도" sends the same uploadKey (AC5.1.4)', async () => {
    const { fake } = setUp();
    const first = deferred<Result<UploadAnswer>>();
    fake.upload = () => first.promise;
    consent();
    pickFile(fileOf('a.jpg', 'image/jpeg'));
    await screen.findByTestId('upload-preview');
    expect(fake.uploads).toHaveLength(0);
    fireEvent.click(screen.getByTestId('upload-submit'));
    await waitFor(() => expect(fake.uploads).toHaveLength(1));
    act(() => fake.progress?.(42));
    expect(screen.getByText('42%')).toBeTruthy();
    await act(async () => first.resolve(fail('NETWORK', true)));
    await screen.findByText('올리지 못했어요');
    expect(imgSrc(screen.getByTestId('upload-retry'))).toBe(ICONS.restart);

    fake.upload = () => ok({ alreadyUploaded: true, myPendingCount: 1 });
    fireEvent.click(screen.getByTestId('upload-retry'));
    await waitFor(() => expect(fake.uploads).toHaveLength(2));
    expect(fake.uploads[1]?.uploadKey).toBe(fake.uploads[0]?.uploadKey);
    expect(fake.uploads[1]?.consent).toBe(true);
    await screen.findByTestId('upload-done');
  });

  it('success shows the done line and the pending count, then clears consent for the next photo (BR2.1)', async () => {
    const { fake, clock } = setUp();
    fake.upload = () => {
      fake.list = () => ok({ photos: [], myPendingCount: 2, mySubmissions: [{ uploadedAt: '2026-12-27T00:00:00Z', status: 'pending' }] });
      return ok({ alreadyUploaded: false, myPendingCount: 2 });
    };
    consent();
    pickFile(fileOf('a.png', 'image/png'));
    fireEvent.click(await screen.findByTestId('upload-submit'));
    await screen.findByText('올렸어요. 두 사람이 확인한 뒤 정원에 보여요');
    expect(textOf('photos-pending')).toBe('확인을 기다리는 사진 2장');
    act(() => clock.tick(4_000));
    expect(isChecked('upload-consent')).toBe(false);
    expect(isDisabled('upload-pick')).toBe(true);
    // Each picked photo gets its own key.
    consent();
    pickFile(fileOf('b.png', 'image/png'));
    fireEvent.click(await screen.findByTestId('upload-submit'));
    await waitFor(() => expect(fake.uploads).toHaveLength(2));
    expect(fake.uploads[1]?.uploadKey).not.toBe(fake.uploads[0]?.uploadKey);
  });

  it('does not send a preview discarded or closed before confirmation', async () => {
    const { fake, unmount } = setUp();
    consent();
    pickFile(fileOf('a.jpg', 'image/jpeg'));
    await screen.findByTestId('upload-preview');
    expect(fake.uploads).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: '선택 취소' }));
    expect(screen.queryByTestId('upload-preview')).toBeNull();
    pickFile(fileOf('b.jpg', 'image/jpeg'));
    await screen.findByTestId('upload-preview');
    unmount();
    expect(fake.uploads).toHaveLength(0);
  });

  it('RATE_LIMITED says "잠시 뒤 다시 올려 주세요" without a retry button', async () => {
    const { fake } = setUp();
    fake.upload = () => fail('RATE_LIMITED', true);
    consent();
    pickFile(fileOf('a.jpg', 'image/jpeg'));
    fireEvent.click(await screen.findByTestId('upload-submit'));
    await screen.findByText('잠시 뒤 다시 올려 주세요');
    expect(screen.queryByTestId('upload-retry')).toBeNull();
  });

  it('reads on open and every 30 s while open; closing stops it (BR5.5)', async () => {
    const { fake, clock, unmount } = setUp();
    await waitFor(() => expect(fake.listCalls).toBe(1));
    await act(async () => clock.tick(30_000));
    expect(fake.listCalls).toBe(2);
    await act(async () => clock.tick(30_000));
    expect(fake.listCalls).toBe(3);
    unmount();
    clock.tick(90_000);
    expect(fake.listCalls).toBe(3);
    expect(clock.pending()).toBe(0);
  });

  it('keeps the same picture when a read brings the same photo with a URL that has not expired', async () => {
    const far = new Date(Date.now() + 60 * 60_000).toISOString();
    const { fake, clock } = setUp({
      firstList: () => ok({ photos: [photo('p1', { urlExpiresAt: far })], myPendingCount: 0 }),
    });
    const src = imgSrc(await screen.findByTestId('photo-thumb'));
    fake.list = () =>
      ok({
        photos: [photo('p1', { urlExpiresAt: far, thumbUrl: 'https://store.test/new-signature' })],
        myPendingCount: 0,
      });
    await act(async () => clock.tick(30_000));
    expect(fake.listCalls).toBe(2);
    expect(imgSrc(screen.getByTestId('photo-thumb'))).toBe(src);
  });

  it('shows the empty words, and a first read that fails shows "다시 시도" which reads again', async () => {
    setUp();
    await screen.findByText('아직 정원에 걸린 사진이 없어요');
    cleanup();
    const second = setUp({ firstList: () => fail('NETWORK', true) });
    await screen.findByText('사진을 불러오지 못했어요');
    second.fake.list = () => ok({ photos: [photo('p1')], myPendingCount: 0 });
    fireEvent.click(screen.getByTestId('photos-reload'));
    await screen.findByTestId('photo-thumb');
  });

  it('shows my pending photos only as a count, never as pictures (AC5.2.1), and opens an approved one large', async () => {
    setUp({
      firstList: () => ok({ photos: [photo('p1', { nickname: '준호' })], myPendingCount: 3 }),
    });
    const thumb = await screen.findByTestId('photo-thumb');
    expect(screen.getAllByTestId('photo-thumb')).toHaveLength(1);
    expect(textOf('photos-pending')).toBe('확인을 기다리는 사진 3장');
    fireEvent.click(thumb);
    const viewer = screen.getByTestId('photo-viewer');
    expect(imgSrc(viewer)).toContain('display.jpg');
    expect(viewer.textContent).toContain('준호');
    fireEvent.click(screen.getByTestId('photo-viewer-close'));
    expect(screen.queryByTestId('photo-viewer')).toBeNull();
  });
  it('Escape closes only the viewer and returns focus to the album thumbnail', async () => {
    setUp({ firstList: () => ok({ photos: [photo('p1')], myPendingCount: 0 }) });
    const thumb = await screen.findByTestId('photo-thumb');
    thumb.focus();
    fireEvent.click(thumb);
    const viewer = await screen.findByTestId('photo-viewer');
    fireEvent.keyDown(viewer, { key: 'Escape' });
    expect(screen.queryByTestId('photo-viewer')).toBeNull();
    expect(screen.getByTestId('photo-sheet')).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(thumb));
  });
  it('browses approved photos in the large album viewer without returning to the grid', async () => {
    setUp({
      firstList: () =>
        ok({ photos: [photo('p1'), photo('p2', { nickname: '준호' })], myPendingCount: 0 }),
    });
    const thumbs = await screen.findAllByTestId('photo-thumb');
    fireEvent.click(thumbs[0]!);
    expect(screen.getByText('1 / 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '다음' }));
    expect(screen.getByText('2 / 2')).toBeTruthy();
    expect(imgSrc(screen.getByTestId('photo-viewer'))).toContain('/p2/');
    fireEvent.click(screen.getByRole('button', { name: '이전' }));
    expect(imgSrc(screen.getByTestId('photo-viewer'))).toContain('/p1/');
  });
});
