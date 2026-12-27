/**
 * How the guest screen calls U5's guest API (/api/photos). The guest cookie travels by
 * itself (same origin) and nothing here throws: a network failure, a timeout or an
 * answer that is not the Result shape is `NETWORK` (retryable).
 *
 * The upload goes through XMLHttpRequest so the screen gets upload progress (fetch
 * gives none). The multipart order is uploadKey, consent, then the file (BR2.7: the
 * server reads the two fields before it takes a slot and reads the file).
 */
import type { Result } from '@contracts/common';

export interface GuestPhoto {
  readonly photoId: string;
  readonly nickname: string;
  readonly approvedAt: string;
  /** Signed URL of the display image (long edge 1600 px). */
  readonly url: string;
  /** Signed URL of the 400 px thumbnail. */
  readonly thumbUrl: string;
  readonly urlExpiresAt: string;
}

export interface OwnPhotoSubmission {
  readonly uploadedAt: string;
  readonly status: 'pending' | 'approved' | 'rejected';
}

export interface GuestPhotos {
  /** Approved photos, latest approval first. */
  readonly photos: GuestPhoto[];
  readonly myPendingCount: number;
  readonly mySubmissions?: readonly OwnPhotoSubmission[];
}

export interface UploadAnswer {
  readonly alreadyUploaded: boolean;
  readonly myPendingCount: number;
}

export interface UploadRequest {
  readonly uploadKey: string;
  readonly consent: boolean;
  readonly file: Blob;
  readonly filename: string;
}

export interface PhotosApi {
  list(): Promise<Result<GuestPhotos>>;
  upload(
    request: UploadRequest,
    onProgress?: (percent: number) => void,
  ): Promise<Result<UploadAnswer>>;
}

export const PHOTOS_PATH = '/api/photos';
const UPLOAD_TIMEOUT_MS = 120_000;

const NETWORK: Result<never> = {
  ok: false,
  error: { code: 'NETWORK', retryable: true, message: 'network failure' },
};

function isResult(value: unknown): value is Result<unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as { ok?: unknown; error?: { code?: unknown } };
  return v.ok === true || (v.ok === false && typeof v.error?.code === 'string');
}

/** The answer body as JSON, or null when it is not JSON (a proxy error page, cut-off body). */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

/** The few XMLHttpRequest members the upload uses; tests pass a fake. */
export interface UploadXhr {
  open(method: string, url: string): void;
  send(body: FormData): void;
  timeout: number;
  withCredentials: boolean;
  readonly status: number;
  readonly responseText: string;
  readonly upload: { onprogress: ((event: ProgressEvent) => void) | null };
  onload: (() => void) | null;
  onerror: (() => void) | null;
  ontimeout: (() => void) | null;
  onabort: (() => void) | null;
}

export function createPhotosApi(
  options: {
    readonly fetchImpl?: typeof fetch;
    readonly makeXhr?: () => UploadXhr;
  } = {},
): PhotosApi {
  const fetchImpl = options.fetchImpl ?? ((...args) => fetch(...args));
  const makeXhr = options.makeXhr ?? (() => new XMLHttpRequest() as unknown as UploadXhr);
  return {
    async list() {
      try {
        const response = await fetchImpl(PHOTOS_PATH, { credentials: 'same-origin' });
        const json: unknown = await response.json().catch(() => null);
        return isResult(json) ? (json as Result<GuestPhotos>) : NETWORK;
      } catch {
        return NETWORK;
      }
    },
    upload(request, onProgress) {
      return new Promise<Result<UploadAnswer>>((resolve) => {
        let xhr: UploadXhr;
        try {
          xhr = makeXhr();
          const form = new FormData();
          form.append('uploadKey', request.uploadKey);
          form.append('consent', request.consent ? 'true' : 'false');
          form.append('file', request.file, request.filename);
          xhr.open('POST', PHOTOS_PATH);
          xhr.timeout = UPLOAD_TIMEOUT_MS;
          xhr.withCredentials = true;
          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable && event.total > 0)
              onProgress?.(Math.round((event.loaded / event.total) * 100));
          };
          xhr.onload = () => {
            const json = parseJson(xhr.responseText);
            resolve(isResult(json) ? (json as Result<UploadAnswer>) : NETWORK);
          };
          xhr.onerror = () => resolve(NETWORK);
          xhr.ontimeout = () => resolve(NETWORK);
          xhr.onabort = () => resolve(NETWORK);
          xhr.send(form);
        } catch {
          resolve(NETWORK);
        }
      });
    },
  };
}

/** A fresh upload key for one picked photo (BR2.4): 32 letters and digits. */
export function newUploadKey(): string {
  return crypto.randomUUID().replace(/-/g, '');
}
