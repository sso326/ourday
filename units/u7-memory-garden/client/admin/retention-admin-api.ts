/**
 * What the 기록 보관 tab calls, through the C5 AdminApiClient (paths relative to /admin/api;
 * it sends the admin cookie, never throws, and tells the console when the session ended):
 *
 *   GET  /retention             U7: BulkDeletionStatus with counts
 *   POST /retention/delete-all  U7: 202 and the running status
 */
import type { AdminApiClient } from '@contracts/admin-console-slots';
import type { Result } from '@contracts/common';
import type { BulkDeletionStatus } from '../../domain/bulk-deletion-status';

export type { BulkDeletionStatus } from '../../domain/bulk-deletion-status';

export interface RetentionAdminApi {
  status(): Promise<Result<BulkDeletionStatus>>;
  deleteAll(): Promise<Result<BulkDeletionStatus>>;
}

export function createRetentionAdminApi(api: AdminApiClient): RetentionAdminApi {
  return {
    status: () => api.request<BulkDeletionStatus>('GET', '/retention'),
    deleteAll: () => api.request<BulkDeletionStatus>('POST', '/retention/delete-all'),
  };
}
