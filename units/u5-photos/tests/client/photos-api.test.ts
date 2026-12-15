// The guest photo API client: multipart order uploadKey, consent, file (BR2.7), progress,
// and NETWORK for failures and non-Result answers (plan Step 16).
import { describe, expect, it } from 'vitest';
import { createPhotosApi, newUploadKey, type UploadXhr } from '../../client/photos-api';
import { isValidUploadKey } from '../../domain/photo-limits';

function fakeXhr() {
  const xhr = {
    sent: null as FormData | null,
    opened: [] as string[],
    timeout: 0,
    withCredentials: false,
    status: 200,
    responseText: '',
    upload: { onprogress: null as ((event: ProgressEvent) => void) | null },
    onload: null as (() => void) | null,
    onerror: null as (() => void) | null,
    ontimeout: null as (() => void) | null,
    onabort: null as (() => void) | null,
    open(method: string, url: string) {
      xhr.opened.push(`${method} ${url}`);
    },
    send(body: FormData) {
      xhr.sent = body;
    },
  };
  return xhr;
}

const request = {
  uploadKey: 'key-0123456789abcdef',
  consent: true,
  file: new Blob([new Uint8Array([1])]),
  filename: 'photo.jpg',
};

describe('photos-api upload', () => {
  it('sends uploadKey, consent, then the file, and reports progress', async () => {
    const xhr = fakeXhr();
    const api = createPhotosApi({ makeXhr: () => xhr as unknown as UploadXhr });
    const seen: number[] = [];
    const answer = api.upload(request, (p) => seen.push(p));
    expect(xhr.opened).toEqual(['POST /api/photos']);
    expect([...(xhr.sent?.keys() ?? [])]).toEqual(['uploadKey', 'consent', 'file']);
    expect(xhr.sent?.get('consent')).toBe('true');
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 200 } as ProgressEvent);
    xhr.responseText = JSON.stringify({
      ok: true,
      value: { alreadyUploaded: false, myPendingCount: 1 },
    });
    xhr.onload?.();
    expect(await answer).toEqual({
      ok: true,
      value: { alreadyUploaded: false, myPendingCount: 1 },
    });
    expect(seen).toEqual([25]);
  });

  it('a dropped connection, a timeout or an answer that is not a Result is NETWORK (retryable)', async () => {
    for (const end of ['onerror', 'ontimeout', 'html'] as const) {
      const xhr = fakeXhr();
      const answer = createPhotosApi({ makeXhr: () => xhr as unknown as UploadXhr }).upload(
        request,
      );
      if (end === 'html') {
        xhr.responseText = '<html>bad gateway</html>';
        xhr.onload?.();
      } else xhr[end]?.();
      expect(await answer).toMatchObject({
        ok: false,
        error: { code: 'NETWORK', retryable: true },
      });
    }
  });

  it('makes upload keys the server accepts', () => {
    const a = newUploadKey();
    expect(isValidUploadKey(a)).toBe(true);
    expect(newUploadKey()).not.toBe(a);
  });
});
