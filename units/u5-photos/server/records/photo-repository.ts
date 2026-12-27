/**
 * U5's table `photo` (entities.md Photo). Every method answers a Result and never
 * throws: a database failure is INTERNAL (retryable) and logged as
 * `photos.store_failed` with the operation name only (monitoring-design.md).
 *
 * Writes for one guest run one at a time through the guest's queue (upload-service,
 * deletion-step); the unique (guest_id, upload_key) constraint keeps one photo per
 * upload even if two requests got past that.
 */
import { err, internalError, ok, type Result } from '@contracts/common';
import { errorFields, type ServerLogger } from '../logger';
import { isUniqueViolation, toDate, toDateOrNull, type Database } from '../db/queryable';
import type { PhotoStatus } from '../../domain/photo-review';

export interface PhotoRecord {
  readonly photoId: string;
  readonly guestId: string;
  readonly uploadKey: string;
  readonly status: PhotoStatus;
  readonly consentedAt: Date;
  readonly uploadedAt: Date;
  readonly width: number;
  readonly height: number;
  readonly byteSize: number;
  readonly reviewedAt: Date | null;
  readonly reviewedBy: string | null;
  readonly approvedAt: Date | null;
}

export interface NewPhoto {
  readonly photoId: string;
  readonly guestId: string;
  readonly uploadKey: string;
  readonly consentedAt: Date;
  readonly uploadedAt: Date;
  readonly width: number;
  readonly height: number;
  readonly byteSize: number;
}

export interface StatusChange {
  readonly status: 'approved' | 'rejected';
  readonly approvedAt: Date | null;
  readonly reviewedAt: Date;
  readonly reviewedBy: string;
}

export type StatusCounts = Readonly<Record<PhotoStatus, number>>;

export const ALREADY_UPLOADED = 'ALREADY_UPLOADED';
const UPLOAD_KEY_CONSTRAINT = 'photo_guest_upload_key_unique';

export interface PhotoRepository {
  /** Errors: ALREADY_UPLOADED (same guest and uploadKey), INTERNAL. */
  insert(photo: NewPhoto): Promise<Result<PhotoRecord>>;
  findByUploadKey(guestId: string, uploadKey: string): Promise<Result<PhotoRecord | null>>;
  get(photoId: string): Promise<Result<PhotoRecord | null>>;
  /** Approved photos, earliest approval first (BR8.1). Every one: C9 and its callers. */
  listApproved(): Promise<Result<PhotoRecord[]>>;
  /**
   * The latest `limit` approved photos, latest approval first; the cap is in the query
   * (LIMIT), not applied after reading (BR5.5 guest collection).
   */
  listLatestApproved(limit: number): Promise<Result<PhotoRecord[]>>;
  /** pending: oldest upload first; approved and rejected: latest review first (BR4.3). */
  listByStatus(status: PhotoStatus): Promise<Result<PhotoRecord[]>>;
  countsByStatus(): Promise<Result<StatusCounts>>;
  /** Changes the status only if it is still `from`. `changed` 0 when it was not. */
  setStatus(
    photoId: string,
    from: PhotoStatus,
    change: StatusChange,
  ): Promise<Result<{ changed: number }>>;
  /** Photos per guest in every status; a guest with none counts 0. */
  countByGuest(guestIds: readonly string[]): Promise<Result<Record<string, number>>>;
  pendingCountOf(guestId: string): Promise<Result<number>>;
  /** Own review receipts only, without photo IDs or image URLs. */
  listOwnSubmissions(guestId: string): Promise<Result<Array<{ uploadedAt: Date; status: PhotoStatus }>>>;
  /** Every photo id of one guest, any status. */
  photoIdsOfGuest(guestId: string): Promise<Result<string[]>>;
  /** Removes one photo's record. `removed` 0 when it was already gone. */
  deleteOne(photoId: string): Promise<Result<{ removed: number }>>;
  deleteAll(): Promise<Result<{ removed: number }>>;
}

interface Row {
  photo_id: string;
  guest_id: string;
  upload_key: string;
  status: PhotoStatus;
  consented_at: unknown;
  uploaded_at: unknown;
  width: number;
  height: number;
  byte_size: number;
  reviewed_at: unknown;
  reviewed_by: string | null;
  approved_at: unknown;
}

const COLUMNS = `photo_id, guest_id, upload_key, status, consented_at, uploaded_at, width, height,
                 byte_size, reviewed_at, reviewed_by, approved_at`;

function recordOf(row: Row): PhotoRecord {
  return {
    photoId: row.photo_id,
    guestId: row.guest_id,
    uploadKey: row.upload_key,
    status: row.status,
    consentedAt: toDate(row.consented_at),
    uploadedAt: toDate(row.uploaded_at),
    width: Number(row.width),
    height: Number(row.height),
    byteSize: Number(row.byte_size),
    reviewedAt: toDateOrNull(row.reviewed_at),
    reviewedBy: row.reviewed_by,
    approvedAt: toDateOrNull(row.approved_at),
  };
}

const ORDER_BY: Readonly<Record<PhotoStatus, string>> = {
  pending: 'uploaded_at ASC, photo_id ASC',
  approved: 'reviewed_at DESC, photo_id DESC',
  rejected: 'reviewed_at DESC, photo_id DESC',
};

export function createPhotoRepository(deps: {
  readonly db: Database;
  readonly logger: ServerLogger;
}): PhotoRepository {
  const { db, logger } = deps;

  async function attempt<T>(operation: string, run: () => Promise<Result<T>>): Promise<Result<T>> {
    try {
      return await run();
    } catch (error) {
      logger.error({
        event: 'photos.store_failed',
        operation: `record.${operation}`,
        ...errorFields(error),
      });
      return internalError(`photos.${operation}`);
    }
  }

  return {
    insert: async (photo) => {
      try {
        const r = await db.query<Row>(
          `INSERT INTO photo (photo_id, guest_id, upload_key, status, consented_at, uploaded_at,
                              width, height, byte_size)
           VALUES ($1, $2, $3, 'pending', $4, $5, $6, $7, $8)
           RETURNING ${COLUMNS}`,
          [
            photo.photoId,
            photo.guestId,
            photo.uploadKey,
            photo.consentedAt,
            photo.uploadedAt,
            photo.width,
            photo.height,
            photo.byteSize,
          ],
        );
        const row = r.rows[0];
        if (!row) return internalError('photos.insert');
        return ok(recordOf(row));
      } catch (error) {
        if (isUniqueViolation(error, UPLOAD_KEY_CONSTRAINT))
          return err(ALREADY_UPLOADED, 'this upload was already saved');
        logger.error({
          event: 'photos.store_failed',
          operation: 'record.insert',
          ...errorFields(error),
        });
        return internalError('photos.insert');
      }
    },
    findByUploadKey: (guestId, uploadKey) =>
      attempt('find', async () => {
        const r = await db.query<Row>(
          `SELECT ${COLUMNS} FROM photo WHERE guest_id = $1 AND upload_key = $2`,
          [guestId, uploadKey],
        );
        const row = r.rows[0];
        return ok(row ? recordOf(row) : null);
      }),
    get: (photoId) =>
      attempt('get', async () => {
        const r = await db.query<Row>(`SELECT ${COLUMNS} FROM photo WHERE photo_id = $1`, [
          photoId,
        ]);
        const row = r.rows[0];
        return ok(row ? recordOf(row) : null);
      }),
    listApproved: () =>
      attempt('list', async () => {
        const r = await db.query<Row>(
          `SELECT ${COLUMNS} FROM photo WHERE status = 'approved' ORDER BY approved_at ASC, photo_id ASC`,
        );
        return ok(r.rows.map(recordOf));
      }),
    listLatestApproved: (limit) =>
      attempt('list', async () => {
        const r = await db.query<Row>(
          `SELECT ${COLUMNS} FROM photo WHERE status = 'approved'
           ORDER BY approved_at DESC, photo_id DESC LIMIT $1`,
          [limit],
        );
        return ok(r.rows.map(recordOf));
      }),
    listOwnSubmissions: (guestId) =>
      attempt('own-submissions', async () => {
        const r = await db.query<{ uploaded_at: unknown; status: PhotoStatus }>(
          'SELECT uploaded_at, status FROM photo WHERE guest_id = $1 ORDER BY uploaded_at DESC, photo_id DESC',
          [guestId],
        );
        return ok(r.rows.map(row => ({ uploadedAt: toDate(row.uploaded_at), status: row.status })));
      }),
    listByStatus: (status) =>
      attempt('list', async () => {
        const r = await db.query<Row>(
          `SELECT ${COLUMNS} FROM photo WHERE status = $1 ORDER BY ${ORDER_BY[status]}`,
          [status],
        );
        return ok(r.rows.map(recordOf));
      }),
    countsByStatus: () =>
      attempt('count', async () => {
        const r = await db.query<{ status: PhotoStatus; n: number }>(
          'SELECT status, count(*)::int AS n FROM photo GROUP BY status',
        );
        const counts: Record<PhotoStatus, number> = { pending: 0, approved: 0, rejected: 0 };
        for (const row of r.rows) counts[row.status] = Number(row.n);
        return ok(counts);
      }),
    setStatus: (photoId, from, change) =>
      attempt('review', async () => {
        const r = await db.query(
          `UPDATE photo SET status = $3, approved_at = $4, reviewed_at = $5, reviewed_by = $6
            WHERE photo_id = $1 AND status = $2`,
          [photoId, from, change.status, change.approvedAt, change.reviewedAt, change.reviewedBy],
        );
        return ok({ changed: r.rowCount });
      }),
    countByGuest: (guestIds) =>
      attempt('count', async () => {
        const counts: Record<string, number> = {};
        for (const id of guestIds) counts[id] = 0;
        if (guestIds.length === 0) return ok(counts);
        const r = await db.query<{ guest_id: string; n: number }>(
          'SELECT guest_id, count(*)::int AS n FROM photo WHERE guest_id = ANY($1::text[]) GROUP BY guest_id',
          [[...guestIds]],
        );
        for (const row of r.rows) counts[row.guest_id] = Number(row.n);
        return ok(counts);
      }),
    pendingCountOf: (guestId) =>
      attempt('count', async () => {
        const r = await db.query<{ n: number }>(
          "SELECT count(*)::int AS n FROM photo WHERE guest_id = $1 AND status = 'pending'",
          [guestId],
        );
        return ok(Number(r.rows[0]?.n ?? 0));
      }),
    photoIdsOfGuest: (guestId) =>
      attempt('list', async () => {
        const r = await db.query<{ photo_id: string }>(
          'SELECT photo_id FROM photo WHERE guest_id = $1 ORDER BY uploaded_at ASC, photo_id ASC',
          [guestId],
        );
        return ok(r.rows.map((row) => row.photo_id));
      }),
    deleteOne: (photoId) =>
      attempt('delete', async () => {
        const r = await db.query('DELETE FROM photo WHERE photo_id = $1', [photoId]);
        return ok({ removed: r.rowCount });
      }),
    deleteAll: () =>
      attempt('delete', async () => {
        const r = await db.query('DELETE FROM photo');
        return ok({ removed: r.rowCount });
      }),
  };
}
