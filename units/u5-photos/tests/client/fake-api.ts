/**
 * Stand-ins for U5's photos-api.ts and image-prep.ts in screen tests
 * (unit-test-instructions "흉내 내기 기준"): answers come from the test, every call is
 * recorded, an answer can be held back, and upload progress is pushed by the test.
 * jsdom cannot decode pictures, so the shrink step is replaced; the original-file
 * check stays the real code.
 */
import type { Result } from '@contracts/common';
import type { PreparedPhoto, PhotoPrep } from '../../client/image-prep';
import { checkOriginal } from '../../client/image-prep';
import type {
  GuestPhoto,
  GuestPhotos,
  PhotosApi,
  UploadAnswer,
  UploadRequest,
} from '../../client/photos-api';

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = (code: string, retryable = false): Result<never> => ({
  ok: false,
  error: { code, retryable, message: `test ${code}` },
});

export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

export const photo = (id: string, overrides: Partial<GuestPhoto> = {}): GuestPhoto => ({
  photoId: id,
  nickname: '민지',
  approvedAt: '2027-01-05T03:00:00.000Z',
  url: `https://store.test/photos/${id}/display.jpg?signature=a`,
  thumbUrl: `https://store.test/photos/${id}/thumb.jpg?signature=a`,
  urlExpiresAt: '2027-01-05T03:15:00.000Z',
  ...overrides,
});

type Answer<T> = Result<T> | Promise<Result<T>>;

export interface FakePhotosApi {
  readonly api: PhotosApi;
  readonly uploads: UploadRequest[];
  listCalls: number;
  list: () => Answer<GuestPhotos>;
  upload: (request: UploadRequest) => Answer<UploadAnswer>;
  /** The progress callback of the upload in flight. */
  progress: ((percent: number) => void) | null;
}

export function createFakePhotosApi(initial: Partial<GuestPhotos> = {}): FakePhotosApi {
  const fake: FakePhotosApi = {
    uploads: [],
    listCalls: 0,
    progress: null,
    list: () => ok({ photos: [], myPendingCount: 0, ...initial }),
    upload: () => ok({ alreadyUploaded: false, myPendingCount: 1 }),
    api: {
      list: async () => {
        fake.listCalls += 1;
        return fake.list();
      },
      upload: async (request, onProgress) => {
        fake.uploads.push(request);
        fake.progress = onProgress ?? null;
        return fake.upload(request);
      },
    },
  };
  return fake;
}

/** A PhotoPrep whose shrink step answers what the test says; the original check is real. */
export function createFakePrep(
  prepare: (file: File) => Answer<PreparedPhoto> = () =>
    ok({ blob: new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' }) }),
): PhotoPrep & { prepared: File[] } {
  const prepared: File[] = [];
  return {
    prepared,
    check: checkOriginal,
    prepare: async (file) => {
      prepared.push(file);
      return prepare(file);
    },
  };
}

/** A File of `bytes` length (content does not matter to the original check). */
export function fileOf(name: string, type: string, bytes = 1_000): File {
  const file = new File([new Uint8Array(Math.min(bytes, 16))], name, { type });
  if (bytes > 16) Object.defineProperty(file, 'size', { value: bytes });
  return file;
}
