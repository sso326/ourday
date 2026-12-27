/**
 * Reading photos (BR5.1 to BR5.5, BR8.1, BR4.3):
 * - the guest collection: the latest 200 approved photos only (BR5.5; the cap is the
 *   query's LIMIT), latest approval first, each with signed display and thumbnail
 *   URLs, plus the guest's own review statuses and pending count. A pending or rejected photo's id or
 *   address is never in it (AC5.2.1, AC5.2.3);
 * - the C9 list: every approved photo in approval order, display URL only (no cap);
 * - the admin list: one status at a time with the counts of all three (no cap).
 * URLs are signed at the start of the current 10-minute window (BR5.3). If one cannot
 * be signed the whole answer is STORAGE_UNAVAILABLE (retryable).
 *
 * Nicknames come from C1 getGuest at read time, so a renamed guest shows the new name.
 * C1 offers only getGuest(guestId) for this (listGuests needs an admin), so each
 * distinct guest is asked once, all at the same time. A guest C1 no longer knows
 * (deleted or blocked) shows an empty nickname; the deletion step removes a deleted
 * guest's photos. Any other C1 failure fails the read.
 */
import { ok, type Result } from '@contracts/common';
import type { ApprovedPhoto } from '@contracts/photos-read';
import type { GuestIdentityApi } from '@contracts/guest-identity';
import { GUEST_COLLECTION_MAX } from '../../domain/photo-limits';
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
  readonly mySubmissions: readonly { uploadedAt: string; status: PhotoStatus }[];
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

  /** Nicknames of the photos' guests: one C1 call per distinct guest, made concurrently. */
  async function nicknames(records: readonly PhotoRecord[]): Promise<Result<Map<string, string>>> {
    const guestIds = [...new Set(records.map((r) => r.guestId))];
    const answers = await Promise.all(guestIds.map((guestId) => guests.getGuest(guestId)));
    const names = new Map<string, string>();
    for (const [i, guestId] of guestIds.entries()) {
      const guest = answers[i];
      if (guest === undefined) continue;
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

  /**
   * Approved photos with names and signed URLs. `latest` reads only that many, latest
   * approval first (guest collection); without it, every one in approval order (C9).
   */
  async function approvedViews(withThumb: boolean, latest?: number): Promise<Result<GuestPhoto[]>> {
    const approved =
      latest === undefined ? await repo.listApproved() : await repo.listLatestApproved(latest);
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
      // The latest 200, latest approval first (rules.md BR5.5, BR8.1).
      const views = await approvedViews(true, GUEST_COLLECTION_MAX);
      if (!views.ok) return views;
      const own = await repo.listOwnSubmissions(guestId);
      if (!own.ok) return own;
      return ok({ photos: views.value, myPendingCount: own.value.filter(record => record.status === 'pending').length,
        mySubmissions: own.value.map(record => ({ uploadedAt: record.uploadedAt.toISOString(), status: record.status })) });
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
