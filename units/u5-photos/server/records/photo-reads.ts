/**
 * Reading photos (BR5.1 to BR5.4, BR8.1, BR4.3):
 * - the guest collection: approved photos only, latest approval first, each with
 *   signed display and thumbnail URLs, plus the guest's own pending count. A pending
 *   or rejected photo's id or address is never in it (AC5.2.1, AC5.2.3);
 * - the C9 list: approved photos in approval order, display URL only;
 * - the admin list: one status at a time with the counts of all three.
 * URLs are signed at the start of the current 10-minute window (BR5.3). If one cannot
 * be signed the whole answer is STORAGE_UNAVAILABLE (retryable).
 *
 * Nicknames come from C1 getGuest at read time, so a renamed guest shows the new name.
 * A guest C1 no longer knows (deleted or blocked) shows an empty nickname; the
 * deletion step removes a deleted guest's photos.
 */
import { ok, type Result } from '@contracts/common';
import type { ApprovedPhoto } from '@contracts/photos-read';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import { signingWindow } from '../../domain/signing-window';
import type { PhotoStatus } from '../../domain/photo-review';
import type { Clock } from '../clock';
import { displayKey, thumbKey, type PhotoStorage } from '../storage/photo-storage';
import type { PhotoRecord, PhotoRepository, StatusCounts } from './photo-repository';

export interface GuestPhoto extends ApprovedPhoto {
  readonly thumbUrl: string;
}

export interface GuestPhotos {
  readonly photos: GuestPhoto[];
  readonly myPendingCount: number;
}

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
  readonly counts: StatusCounts;
  readonly photos: AdminPhoto[];
}

export interface PhotoReads {
  guestCollection(guestId: string): Promise<Result<GuestPhotos>>;
  approvedPhotos(): Promise<Result<ApprovedPhoto[]>>;
  adminList(status: PhotoStatus): Promise<Result<AdminPhotoList>>;
}

interface Signed {
  readonly url: string;
  readonly thumbUrl: string;
  readonly urlExpiresAt: string;
}

export function createPhotoReads(deps: {
  readonly repo: PhotoRepository;
  readonly storage: PhotoStorage;
  readonly guests: Pick<GuestIdentityApi, 'getGuest'>;
  readonly clock: Clock;
}): PhotoReads {
  const { repo, storage, guests, clock } = deps;

  /** Nicknames of the photos' guests, one C1 call per guest. */
  async function nicknames(records: readonly PhotoRecord[]): Promise<Result<Map<string, string>>> {
    const names = new Map<string, string>();
    for (const guestId of new Set(records.map((r) => r.guestId))) {
      const guest = await guests.getGuest(guestId);
      if (guest.ok) names.set(guestId, guest.value.nickname);
      else if (guest.error.code === 'NOT_FOUND') names.set(guestId, '');
      else return guest;
    }
    return ok(names);
  }

  /** Signs both files of each photo in the current window. */
  async function signAll(
    records: readonly PhotoRecord[],
    withThumb: boolean,
  ): Promise<Result<Map<string, Signed>>> {
    const window = signingWindow(clock.now());
    const signed = new Map<string, Signed>();
    for (const record of records) {
      const url = await storage.sign(
        displayKey(record.photoId),
        window.signingDate,
        window.expiresInSeconds,
      );
      if (!url.ok) return url;
      let thumbUrl = '';
      if (withThumb) {
        const thumb = await storage.sign(
          thumbKey(record.photoId),
          window.signingDate,
          window.expiresInSeconds,
        );
        if (!thumb.ok) return thumb;
        thumbUrl = thumb.value;
      }
      signed.set(record.photoId, {
        url: url.value,
        thumbUrl,
        urlExpiresAt: window.expiresAt.toISOString(),
      });
    }
    return ok(signed);
  }

  async function approvedViews(withThumb: boolean): Promise<Result<GuestPhoto[]>> {
    const approved = await repo.listApproved();
    if (!approved.ok) return approved;
    const names = await nicknames(approved.value);
    if (!names.ok) return names;
    const signed = await signAll(approved.value, withThumb);
    if (!signed.ok) return signed;
    return ok(
      approved.value.map((record) => {
        const s = signed.value.get(record.photoId);
        return {
          photoId: record.photoId,
          nickname: names.value.get(record.guestId) ?? '',
          approvedAt: (record.approvedAt ?? record.uploadedAt).toISOString(),
          url: s?.url ?? '',
          thumbUrl: s?.thumbUrl ?? '',
          urlExpiresAt: s?.urlExpiresAt ?? '',
        };
      }),
    );
  }

  return {
    async guestCollection(guestId) {
      const views = await approvedViews(true);
      if (!views.ok) return views;
      const pending = await repo.pendingCountOf(guestId);
      if (!pending.ok) return pending;
      // The sheet shows the latest approval first (rules.md BR8.1).
      return ok({ photos: [...views.value].reverse(), myPendingCount: pending.value });
    },
    async approvedPhotos() {
      const views = await approvedViews(false);
      if (!views.ok) return views;
      return ok(
        views.value.map(({ photoId, nickname, approvedAt, url, urlExpiresAt }) => ({
          photoId,
          nickname,
          approvedAt,
          url,
          urlExpiresAt,
        })),
      );
    },
    async adminList(status) {
      const counts = await repo.countsByStatus();
      if (!counts.ok) return counts;
      const records = await repo.listByStatus(status);
      if (!records.ok) return records;
      const names = await nicknames(records.value);
      if (!names.ok) return names;
      const signed = await signAll(records.value, true);
      if (!signed.ok) return signed;
      return ok({
        counts: counts.value,
        photos: records.value.map((record) => {
          const s = signed.value.get(record.photoId);
          return {
            photoId: record.photoId,
            nickname: names.value.get(record.guestId) ?? '',
            status: record.status,
            uploadedAt: record.uploadedAt.toISOString(),
            reviewedAt: record.reviewedAt?.toISOString() ?? null,
            approvedAt: record.approvedAt?.toISOString() ?? null,
            width: record.width,
            height: record.height,
            url: s?.url ?? '',
            thumbUrl: s?.thumbUrl ?? '',
            urlExpiresAt: s?.urlExpiresAt ?? '',
          };
        }),
      });
    },
  };
}
