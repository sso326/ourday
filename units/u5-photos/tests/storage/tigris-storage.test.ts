// The Tigris store with the S3 SDK calls replaced: only the command shapes are checked
// (unit-test-instructions "흉내 내기 기준"; plan Step 11). No network.
import { describe, expect, it } from 'vitest';
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import {
  createTigrisPhotoStorage,
  type S3Calls,
  type TigrisSettings,
} from '../../server/storage/tigris-storage';
import { signingWindow } from '../../domain/signing-window';

const SETTINGS: TigrisSettings = {
  bucket: 'ourday-photos-test',
  endpoint: 'https://t3.storage.dev',
  region: 'auto',
  accessKeyId: 'test-access-key',
  secretAccessKey: 'test-secret-key',
};

interface Recorded {
  sent: unknown[];
  presigned: Array<{
    command: GetObjectCommand;
    options: { signingDate: Date; expiresIn: number };
  }>;
}

function fakeCalls(answer: (command: unknown) => unknown = () => ({})): S3Calls & Recorded {
  const recorded: Recorded = { sent: [], presigned: [] };
  return {
    ...recorded,
    async send(command) {
      recorded.sent.push(command);
      return answer(command);
    },
    async presign(command, options) {
      recorded.presigned.push({ command, options });
      return `https://ourday-photos-test.t3.storage.dev/${command.input.Key}?X-Amz-Signature=abc`;
    },
  };
}

describe('Tigris photo store (S3 commands)', () => {
  it('put sends PutObject with the bucket, key and JPEG type', async () => {
    const calls = fakeCalls();
    const store = createTigrisPhotoStorage(SETTINGS, calls);
    expect(await store.put('photos/p1/display.jpg', new Uint8Array([1]))).toEqual({
      ok: true,
      value: undefined,
    });
    const [command] = calls.sent;
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect((command as PutObjectCommand).input).toMatchObject({
      Bucket: 'ourday-photos-test',
      Key: 'photos/p1/display.jpg',
      ContentType: 'image/jpeg',
    });
  });

  it('sign presigns GetObject at the window start for 900 seconds', async () => {
    const calls = fakeCalls();
    const store = createTigrisPhotoStorage(SETTINGS, calls);
    const w = signingWindow(new Date('2027-01-05T03:07:00Z'));
    const url = await store.sign('photos/p1/thumb.jpg', w.signingDate, w.expiresInSeconds);
    expect(url.ok).toBe(true);
    const [call] = calls.presigned;
    expect(call?.command.input).toEqual({
      Bucket: 'ourday-photos-test',
      Key: 'photos/p1/thumb.jpg',
    });
    expect(call?.options).toEqual({
      signingDate: new Date('2027-01-05T03:00:00Z'),
      expiresIn: 900,
    });
  });

  it('delete sends DeleteObject', async () => {
    const calls = fakeCalls();
    await createTigrisPhotoStorage(SETTINGS, calls).delete('photos/p1/thumb.jpg');
    expect(calls.sent[0]).toBeInstanceOf(DeleteObjectCommand);
    expect((calls.sent[0] as DeleteObjectCommand).input).toEqual({
      Bucket: 'ourday-photos-test',
      Key: 'photos/p1/thumb.jpg',
    });
  });

  it('deletePrefix lists page by page and deletes what it found', async () => {
    const calls = fakeCalls((command) => {
      if (command instanceof ListObjectsV2Command) {
        return command.input.ContinuationToken === undefined
          ? {
              Contents: [{ Key: 'photos/a/display.jpg' }, { Key: 'photos/a/thumb.jpg' }],
              IsTruncated: true,
              NextContinuationToken: 't2',
            }
          : { Contents: [{ Key: 'photos/b/display.jpg' }], IsTruncated: false };
      }
      return {};
    });
    expect(await createTigrisPhotoStorage(SETTINGS, calls).deletePrefix('photos/')).toEqual({
      ok: true,
      value: { deleted: 3 },
    });
    const deletes = calls.sent.filter(
      (c) => c instanceof DeleteObjectsCommand,
    ) as DeleteObjectsCommand[];
    expect(deletes.map((d) => d.input.Delete?.Objects?.map((o) => o.Key))).toEqual([
      ['photos/a/display.jpg', 'photos/a/thumb.jpg'],
      ['photos/b/display.jpg'],
    ]);
    const lists = calls.sent.filter(
      (c) => c instanceof ListObjectsV2Command,
    ) as ListObjectsV2Command[];
    expect(lists.map((l) => l.input.Prefix)).toEqual(['photos/', 'photos/']);
  });

  it('an SDK error, or objects left by DeleteObjects, become STORAGE_UNAVAILABLE without throwing', async () => {
    const failing = fakeCalls(() => {
      throw Object.assign(new Error('Access Denied for key photos/p1'), { name: 'AccessDenied' });
    });
    const put = await createTigrisPhotoStorage(SETTINGS, failing).put(
      'photos/p1/display.jpg',
      new Uint8Array([1]),
    );
    expect(put).toMatchObject({
      ok: false,
      error: { code: 'STORAGE_UNAVAILABLE', retryable: true },
    });
    // The developer message carries the error class, never the SDK message (it may echo the key).
    if (!put.ok) expect(put.error.message).not.toContain('photos/p1');

    const partial = fakeCalls((command) =>
      command instanceof ListObjectsV2Command
        ? { Contents: [{ Key: 'photos/a/display.jpg' }], IsTruncated: false }
        : { Errors: [{ Key: 'photos/a/display.jpg', Code: 'InternalError' }] },
    );
    expect(await createTigrisPhotoStorage(SETTINGS, partial).deletePrefix('photos/')).toMatchObject(
      {
        ok: false,
        error: { code: 'STORAGE_UNAVAILABLE' },
      },
    );
  });
});
