/**
 * U5 admin API calls through the C5 api client (it adds /admin/api, sends the admin
 * cookie and the origin, and tells the U3 shell when the session ended).
 */
import type { AdminApiClient } from '@contracts/admin-console-slots';
import type { GardenState } from '@contracts/garden-state';

export type PhotoStatus = 'pending' | 'approved' | 'rejected';
export type ReviewTarget = 'approved' | 'rejected';

/** One photo as GET /admin/api/photos sends it (photo-reads AdminPhoto). */
export interface AdminPhoto {
  readonly photoId: string;
  readonly nickname: string;
  readonly status: PhotoStatus;
  readonly uploadedAt: string;
  readonly reviewedAt: string | null;
  readonly approvedAt: string | null;
  readonly width: number;
  readonly height: number;
  readonly url: string;
  readonly thumbUrl: string;
  readonly urlExpiresAt: string;
}

export interface AdminPhotoList {
  readonly counts: Readonly<Record<PhotoStatus, number>>;
  readonly photos: AdminPhoto[];
  readonly uploadsOpen: boolean;
}

export interface ReviewAnswer {
  readonly photoId: string;
  readonly status: PhotoStatus;
  readonly changed: boolean;
}

export const photoRequests = {
  list: (api: AdminApiClient, status: PhotoStatus) =>
    api.request<AdminPhotoList>('GET', `/photos?status=${status}`),
  review: (api: AdminApiClient, photoId: string, to: ReviewTarget) =>
    api.request<ReviewAnswer>('POST', `/photos/${encodeURIComponent(photoId)}/review`, { to }),
  setUploads: (api: AdminApiClient, open: boolean) =>
    api.request<GardenState>('POST', '/photos/uploads', { open }),
};
