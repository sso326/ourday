/**
 * Tigris photo store through the S3 API (infrastructure-specification "사진 저장소").
 * Endpoint, bucket, keys and region come only from the settings handed in (apps/web
 * reads them from the server's environment); nothing here reads `process.env`, and
 * this file is server-only (never in a browser bundle, tests/build checks it).
 *
 * Tigris answers virtual-hosted style requests at https://t3.storage.dev with region
 * `auto`, so path-style addressing stays off unless the settings turn it on.
 * Signed URLs are signed at the window start handed in (BR5.3) and valid 900 s.
 */
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
  type ListObjectsV2CommandOutput,
  type GetObjectCommandOutput,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ok, type Result } from '@contracts/common';
import { storageUnavailable, type PhotoStorage } from './photo-storage';

export interface TigrisSettings {
  readonly bucket: string;
  readonly endpoint: string;
  readonly region: string;
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
  /** Off for Tigris; on only for an S3-compatible store that needs path style. */
  readonly forcePathStyle?: boolean;
}

type AnyCommand =
  | PutObjectCommand
  | GetObjectCommand
  | DeleteObjectCommand
  | DeleteObjectsCommand
  | ListObjectsV2Command;

/** The two SDK calls the store makes; tests replace them to check the command shapes. */
export interface S3Calls {
  send(command: AnyCommand): Promise<unknown>;
  presign(
    command: GetObjectCommand,
    options: { signingDate: Date; expiresIn: number },
  ): Promise<string>;
}

export function s3CallsFor(settings: TigrisSettings): S3Calls {
  const client = new S3Client({
    endpoint: settings.endpoint,
    region: settings.region,
    forcePathStyle: settings.forcePathStyle ?? false,
    credentials: {
      accessKeyId: settings.accessKeyId,
      secretAccessKey: settings.secretAccessKey,
    },
  });
  return {
    send: (command) => client.send(command as never),
    presign: (command, options) => getSignedUrl(client, command, options),
  };
}

/** S3 DeleteObjects takes up to 1000 keys per call. */
const DELETE_BATCH = 1000;

export function createTigrisPhotoStorage(
  settings: TigrisSettings,
  calls: S3Calls = s3CallsFor(settings),
): PhotoStorage {
  const Bucket = settings.bucket;
  /** Turns a thrown SDK error into STORAGE_UNAVAILABLE; withStoreLogging logs it. */
  const attempt = async <T>(operation: string, run: () => Promise<T>): Promise<Result<T>> => {
    try {
      return ok(await run());
    } catch (error) {
      // Never thrown on: the caller gets a Result carrying the SDK error name and code,
      // and withStoreLogging writes photos.store_failed with them.
      return storageUnavailable<T>(operation, error);
    }
  };

  return {
    put: (key, bytes) =>
      attempt('put', async () => {
        await calls.send(
          new PutObjectCommand({
            Bucket,
            Key: key,
            Body: bytes,
            ContentType: 'image/jpeg',
            CacheControl: 'private, max-age=900',
          }),
        );
      }),
    get: (key) =>
      attempt('get', async () => {
        const response = (await calls.send(
          new GetObjectCommand({ Bucket, Key: key }),
        )) as GetObjectCommandOutput;
        if (!response.Body) throw new Error('missing photo body');
        const bytes = await response.Body.transformToByteArray();
        if (bytes.byteLength === 0 || bytes.byteLength > 10 * 1024 * 1024)
          throw new Error('invalid stored JPEG size');
        return bytes;
      }),
    delete: (key) =>
      attempt('delete', async () => {
        await calls.send(new DeleteObjectCommand({ Bucket, Key: key }));
      }),
    deletePrefix: (prefix) =>
      attempt('delete', async () => {
        let deleted = 0;
        let token: string | undefined;
        do {
          const page = (await calls.send(
            new ListObjectsV2Command(
              token === undefined
                ? { Bucket, Prefix: prefix }
                : { Bucket, Prefix: prefix, ContinuationToken: token },
            ),
          )) as ListObjectsV2CommandOutput;
          const keys = (page.Contents ?? [])
            .map((o) => o.Key)
            .filter((k): k is string => typeof k === 'string');
          for (let i = 0; i < keys.length; i += DELETE_BATCH) {
            const batch = keys.slice(i, i + DELETE_BATCH);
            const answer = (await calls.send(
              new DeleteObjectsCommand({
                Bucket,
                Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
              }),
            )) as { Errors?: unknown[] } | undefined;
            if (answer?.Errors && answer.Errors.length > 0) {
              throw new Error(`${answer.Errors.length} objects were not deleted`);
            }
            deleted += batch.length;
          }
          token = page.IsTruncated ? page.NextContinuationToken : undefined;
        } while (token !== undefined);
        return { deleted };
      }),
    sign: (key, signingDate, expiresInSeconds) =>
      attempt('sign', () =>
        calls.presign(new GetObjectCommand({ Bucket, Key: key }), {
          signingDate,
          expiresIn: expiresInSeconds,
        }),
      ),
  };
}
