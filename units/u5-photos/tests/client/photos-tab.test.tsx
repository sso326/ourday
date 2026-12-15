// A4 photo review tab (W3, W4): the C5 registration, the switch follows the garden state,
// group buttons and counts, the right review buttons per group (BR4.2), empty words, a
// failure message, and an ended session stops the tab (the U3 shell shows login).
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminApiClient, AdminHttpMethod } from '@contracts/admin-console-slots';
import type { Result } from '@contracts/common';
import { PhotosTab } from '../../client/admin/PhotosTab';
import { PHOTOS_TAB } from '../../client/admin/photos-tab';
import type { AdminPhoto, AdminPhotoList, PhotoStatus } from '../../client/admin/photos-admin-api';
import { fail, ok } from './fake-api';

afterEach(cleanup);

type Handler = (body: unknown) => Result<unknown> | Promise<Result<unknown>>;

function createFakeAdminApi() {
  const routes = new Map<string, Handler>();
  const calls: Array<{ route: string; body: unknown }> = [];
  const api: AdminApiClient = {
    async request<T>(method: AdminHttpMethod, path: string, body?: unknown) {
      calls.push({ route: `${method} ${path}`, body });
      const handler = routes.get(`${method} ${path}`);
      if (!handler) return fail('NOT_FOUND') as Result<T>;
      return (await handler(body)) as Result<T>;
    },
  };
  return {
    api,
    calls,
    on: (method: AdminHttpMethod, path: string, h: Handler) => routes.set(`${method} ${path}`, h),
  };
}

type FakeAdmin = ReturnType<typeof createFakeAdminApi>;

const adminPhoto = (id: string, status: PhotoStatus): AdminPhoto => ({
  photoId: id,
  nickname: '민지',
  status,
  uploadedAt: '2027-01-05T03:30:00.000Z',
  reviewedAt: status === 'pending' ? null : '2027-01-05T04:00:00.000Z',
  approvedAt: status === 'approved' ? '2027-01-05T04:00:00.000Z' : null,
  width: 1600,
  height: 1200,
  url: `https://store.test/photos/${id}/display.jpg?signature=a`,
  thumbUrl: `https://store.test/photos/${id}/thumb.jpg?signature=a`,
  urlExpiresAt: '2027-01-05T04:15:00.000Z',
});

function lists(server: FakeAdmin, data: Record<PhotoStatus, AdminPhoto[]>, uploadsOpen = true) {
  const counts = {
    pending: data.pending.length,
    approved: data.approved.length,
    rejected: data.rejected.length,
  };
  for (const status of ['pending', 'approved', 'rejected'] as const) {
    server.on('GET', `/photos?status=${status}`, () =>
      ok<AdminPhotoList>({ counts, photos: data[status], uploadsOpen }),
    );
  }
}

const renderTab = (server: FakeAdmin) =>
  render(<PhotosTab api={server.api} onSessionEnded={vi.fn()} />);
const textOf = (testId: string) => screen.getByTestId(testId).textContent ?? '';

describe('PhotosTab (A4)', () => {
  it('is registered as the C5 tab "사진" with id photos, order 50', () => {
    expect(PHOTOS_TAB).toMatchObject({ id: 'photos', label: '사진', order: 50 });
    expect(PHOTOS_TAB.component).toBe(PhotosTab);
  });

  it('opens on the pending group with counts; each group shows its own buttons', async () => {
    const server = createFakeAdminApi();
    lists(server, {
      pending: [adminPhoto('p1', 'pending')],
      approved: [adminPhoto('a1', 'approved')],
      rejected: [adminPhoto('r1', 'rejected')],
    });
    renderTab(server);
    await screen.findByTestId('photos-admin-filter-pending');
    expect(textOf('photos-admin-filter-pending')).toBe('대기 1');
    expect(textOf('photos-admin-filter-approved')).toBe('승인 1');
    expect(textOf('photos-admin-filter-rejected')).toBe('거절 1');

    fireEvent.click(screen.getByTestId('photos-admin-cell-p1'));
    expect(textOf('photos-admin-approve')).toBe('승인');
    expect(textOf('photos-admin-reject')).toBe('거절');

    fireEvent.click(screen.getByTestId('photos-admin-filter-approved'));
    fireEvent.click(await screen.findByTestId('photos-admin-cell-a1'));
    expect(textOf('photos-admin-reject')).toBe('내리기');
    expect(screen.queryByTestId('photos-admin-approve')).toBeNull();

    fireEvent.click(screen.getByTestId('photos-admin-filter-rejected'));
    fireEvent.click(await screen.findByTestId('photos-admin-cell-r1'));
    expect(textOf('photos-admin-approve')).toBe('다시 승인');
    expect(screen.queryByTestId('photos-admin-reject')).toBeNull();
  });

  it('approving sends { to: approved }, reads again and moves to the next pending photo', async () => {
    const server = createFakeAdminApi();
    lists(server, {
      pending: [adminPhoto('p1', 'pending'), adminPhoto('p2', 'pending')],
      approved: [],
      rejected: [],
    });
    server.on('POST', '/photos/p1/review', () => {
      lists(server, {
        pending: [adminPhoto('p2', 'pending')],
        approved: [adminPhoto('p1', 'approved')],
        rejected: [],
      });
      return ok({ photoId: 'p1', status: 'approved', changed: true });
    });
    renderTab(server);
    fireEvent.click(await screen.findByTestId('photos-admin-cell-p1'));
    fireEvent.click(screen.getByTestId('photos-admin-approve'));
    await waitFor(() => expect(textOf('photos-admin-filter-pending')).toBe('대기 1'));
    expect(server.calls.find((c) => c.route === 'POST /photos/p1/review')?.body).toEqual({
      to: 'approved',
    });
    expect(
      screen.getByTestId('photos-admin-viewer').querySelector('img')?.getAttribute('src'),
    ).toContain('p2');
  });

  it('the switch follows the garden state: "멈추기" sends open false and shows the paused chip', async () => {
    const server = createFakeAdminApi();
    lists(server, { pending: [], approved: [], rejected: [] });
    server.on('POST', '/photos/uploads', (body) =>
      ok({ photoUploadsOpen: (body as { open: boolean }).open }),
    );
    renderTab(server);
    await screen.findByText('사진 받기: 받는 중');
    expect(textOf('photos-admin-toggle')).toBe('멈추기');
    fireEvent.click(screen.getByTestId('photos-admin-toggle'));
    await screen.findByTestId('photos-admin-paused');
    expect(textOf('photos-admin-paused')).toContain('멈춤');
    expect(textOf('photos-admin-toggle')).toBe('다시 받기');
    expect(server.calls.find((c) => c.route === 'POST /photos/uploads')?.body).toEqual({
      open: false,
    });
  });

  it('shows "확인할 사진이 없어요" for an empty pending group and the failure words when a review fails', async () => {
    const server = createFakeAdminApi();
    lists(server, { pending: [], approved: [adminPhoto('a1', 'approved')], rejected: [] });
    server.on('POST', '/photos/a1/review', () => fail('INTERNAL', true));
    renderTab(server);
    await screen.findByTestId('photos-admin-empty');
    expect(textOf('photos-admin-empty')).toBe('확인할 사진이 없어요');
    fireEvent.click(screen.getByTestId('photos-admin-filter-approved'));
    fireEvent.click(await screen.findByTestId('photos-admin-cell-a1'));
    fireEvent.click(screen.getByTestId('photos-admin-reject'));
    await screen.findByTestId('photos-admin-failure');
    expect(textOf('photos-admin-failure')).toBe('처리하지 못했어요. 다시 눌러 주세요');
  });

  it('stops when the session ended, and says when the photo store is off', async () => {
    const ended = createFakeAdminApi();
    ended.on('GET', '/photos?status=pending', () => fail('SESSION_EXPIRED'));
    const { container } = renderTab(ended);
    await waitFor(() => expect(container.querySelector('[data-testid="photos-tab"]')).toBeNull());
    cleanup();
    const off = createFakeAdminApi();
    off.on('GET', '/photos?status=pending', () => fail('STORAGE_UNAVAILABLE', true));
    renderTab(off);
    await screen.findByTestId('photos-admin-error');
    expect(textOf('photos-admin-error')).toContain('지금은 사진을 불러올 수 없어요');
  });
});
