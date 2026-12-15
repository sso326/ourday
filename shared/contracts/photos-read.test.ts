import { describe, expect, it } from 'vitest';
import { err, ok } from './common';
import {
  approvedPhotoSchema,
  PHOTOS_READ_ERRORS,
  type ApprovedPhoto,
  type PhotosReader,
} from './photos-read';

const PHOTO: ApprovedPhoto = {
  photoId: 'photo-1',
  nickname: '민지',
  approvedAt: '2027-01-05T03:00:00.000Z',
  url: 'https://photos.example.test/photos/photo-1/display.jpg?X-Amz-Signature=abc',
  urlExpiresAt: '2027-01-05T03:15:00.000Z',
};

describe('C9 approved photos read (owner U5)', () => {
  it('accepts the C9 ApprovedPhoto shape', () => {
    expect(approvedPhotoSchema.parse(PHOTO)).toEqual(PHOTO);
  });

  it('strips fields it does not know, so a status, guest id or storage key never rides along', () => {
    const parsed = approvedPhotoSchema.parse({
      ...PHOTO,
      guestId: 'guest-minji',
      status: 'approved',
      storedObjectKey: 'photos/photo-1/display.jpg',
    });
    expect(parsed).toEqual(PHOTO);
    expect(Object.keys(parsed).sort()).toEqual(
      ['approvedAt', 'nickname', 'photoId', 'url', 'urlExpiresAt'].sort(),
    );
  });

  it('refuses an empty url and a photo without a url', () => {
    expect(approvedPhotoSchema.safeParse({ ...PHOTO, url: '' }).success).toBe(false);
    const { url: _url, ...noUrl } = PHOTO;
    expect(approvedPhotoSchema.safeParse(noUrl).success).toBe(false);
  });

  it('refuses times that are not ISO 8601 instants', () => {
    expect(approvedPhotoSchema.safeParse({ ...PHOTO, approvedAt: '어제' }).success).toBe(false);
    expect(approvedPhotoSchema.safeParse({ ...PHOTO, urlExpiresAt: 'soon' }).success).toBe(false);
  });

  it('refuses a photo without an id', () => {
    expect(approvedPhotoSchema.safeParse({ ...PHOTO, photoId: '' }).success).toBe(false);
  });

  it('names STORAGE_UNAVAILABLE as its error code', () => {
    expect(PHOTOS_READ_ERRORS.STORAGE_UNAVAILABLE).toBe('STORAGE_UNAVAILABLE');
    expect(Object.values(PHOTOS_READ_ERRORS)).toEqual(['STORAGE_UNAVAILABLE']);
  });

  it('lets a reader answer with Result values only, STORAGE_UNAVAILABLE being retryable', async () => {
    const reader: PhotosReader = {
      listApprovedPhotos: async () => ok([PHOTO]),
      countPhotosByGuest: async (guestIds) => ok(Object.fromEntries(guestIds.map((id) => [id, 0]))),
    };
    expect(await reader.listApprovedPhotos()).toEqual({ ok: true, value: [PHOTO] });
    expect(await reader.countPhotosByGuest(['guest-a', 'guest-b'])).toEqual({
      ok: true,
      value: { 'guest-a': 0, 'guest-b': 0 },
    });

    const down: PhotosReader = {
      ...reader,
      listApprovedPhotos: async () =>
        err(PHOTOS_READ_ERRORS.STORAGE_UNAVAILABLE, 'signing failed', true),
    };
    const result = await down.listApprovedPhotos();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('STORAGE_UNAVAILABLE');
      expect(result.error.retryable).toBe(true);
    }
  });
});
