/**
 * How the venue screen calls the U6 admin API (the admin cookie, Path=/admin, travels
 * from /admin/venue by itself). Nothing here throws: a network failure is `NETWORK`.
 *
 *   GET  /admin/api/venue/frame      the frame list with festivalEndedAt
 *   POST /admin/api/venue/heartbeat  "the venue screen is open" (every 30 s)
 */
import type { Result } from '@contracts/common';
import type { FramePool } from '../../domain/frame-round';
import { requestJson } from '../festival-api';

export const VENUE_FRAME_URL = '/admin/api/venue/frame';
export const VENUE_HEARTBEAT_URL = '/admin/api/venue/heartbeat';

export interface VenueApi {
  readFrame(): Promise<Result<FramePool>>;
  heartbeat(): Promise<Result<null>>;
}

export function createVenueApi(options: { fetchImpl?: typeof fetch } = {}): VenueApi {
  const fetchImpl = options.fetchImpl ?? ((...args) => fetch(...args));
  return {
    readFrame: () => requestJson<FramePool>(fetchImpl, VENUE_FRAME_URL),
    heartbeat: () =>
      requestJson<null>(fetchImpl, VENUE_HEARTBEAT_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      }),
  };
}
