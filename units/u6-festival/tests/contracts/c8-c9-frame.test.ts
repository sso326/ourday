// C8 and C9 as U6 reads them for the celebration frame (BR1.1, BR1.2, BR1.7, BR7.3,
// AC6.2.2): only messages that are not hidden and only approved photos, only the values
// the frame needs, empty lists outside the Festival, and messages alone when C9 cannot
// sign. Runs against the real U4 and U5 behind the real composition.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { err } from '@contracts/common';
import type { GardenRecordsReader } from '@contracts/garden-records-read';
import type { PhotosReader } from '@contracts/photos-read';
import { createFrameService } from '../../server/frame-service';
import { createCapturingLogger } from '../support/capturing-logger';
import { ManualClock } from '../support/manual-clock';
import {
  adminCookie,
  changeMode,
  errorCodeOf,
  festivalOn,
  guestFrame,
  hideMessage,
  plantFlower,
  registerGuest,
  reviewPhoto,
  startTestServer,
  uploadPhoto,
  valueOf,
  venueFrame,
  type FramePoolBody,
  type TestServer,
} from '../support/test-server';

let server: TestServer;
let cookie: string;

beforeEach(async () => {
  server = await startTestServer();
  cookie = (await adminCookie(server)).cookie;
});
afterEach(async () => {
  await server.close();
});

describe('C8 messages in the frame', () => {
  it('lists messages that are not hidden, with messageId, nickname and text only', async () => {
    const a = await registerGuest(server, '수아');
    const b = await registerGuest(server, '민준');
    const c = await registerGuest(server, '하린');
    const shown = await plantFlower(server, a, '두 분 오래오래 행복하세요');
    const hidden = await plantFlower(server, b, '숨길 메시지');
    await plantFlower(server, c); // a flower with no message
    await hideMessage(server, cookie, hidden.messageId ?? '');
    await festivalOn(server, cookie);

    const pool = valueOf<FramePoolBody>(await guestFrame(server, a));
    expect(pool.mode).toBe('festival');
    expect(pool.messages).toEqual([
      { messageId: shown.messageId, nickname: '수아', text: '두 분 오래오래 행복하세요' },
    ]);
    expect(JSON.stringify(pool)).not.toContain('숨길 메시지');
  });

  it('never carries a guest id, a flower id or a flower position', async () => {
    const a = await registerGuest(server, '수아');
    const planted = await plantFlower(server, a, '축하해요');
    await festivalOn(server, cookie);
    const text = (await guestFrame(server, a)).text;
    expect(text).not.toContain(a.guestId);
    expect(text).not.toContain(planted.flowerId);
    expect(text).not.toMatch(/tileX|tileY|spotId|guestId/);
  });
});

describe('C9 photos in the frame', () => {
  it('lists approved photos only, with photoId, nickname, url and urlExpiresAt', async () => {
    const a = await registerGuest(server, '수아');
    const approved = await uploadPhoto(server, a, cookie);
    const rejected = await uploadPhoto(server, a, cookie);
    const pending = await uploadPhoto(server, a, cookie);
    await reviewPhoto(server, cookie, approved, 'approved');
    await reviewPhoto(server, cookie, rejected, 'rejected');
    await festivalOn(server, cookie);

    const pool = valueOf<FramePoolBody>(await guestFrame(server, a));
    expect(pool.photos.map((p) => p.photoId)).toEqual([approved]);
    expect(Object.keys(pool.photos[0] ?? {}).sort()).toEqual(
      ['nickname', 'photoId', 'url', 'urlExpiresAt'].sort(),
    );
    expect(JSON.stringify(pool)).not.toContain(rejected);
    expect(JSON.stringify(pool)).not.toContain(pending);
    expect(pool.photosUnavailable).toBe(false);
  });

  it('answers the messages alone with photosUnavailable when C9 cannot sign (STORAGE_UNAVAILABLE)', async () => {
    const a = await registerGuest(server, '수아');
    await plantFlower(server, a, '축하해요');
    const photo = await uploadPhoto(server, a, cookie);
    await reviewPhoto(server, cookie, photo, 'approved');
    await festivalOn(server, cookie);
    server.storage.fail.sign = () => true;

    const result = await guestFrame(server, a);
    expect(result.status).toBe(200);
    const pool = valueOf<FramePoolBody>(result);
    expect(pool.messages).toHaveLength(1);
    expect(pool.photos).toEqual([]);
    expect(pool.photosUnavailable).toBe(true);
    expect(server.logger.find('festival.photos_unavailable')).toHaveLength(1);
  });
});

describe('outside the Festival', () => {
  it('answers the mode and empty lists in normal mode (BR1.2)', async () => {
    const a = await registerGuest(server, '수아');
    await plantFlower(server, a, '축하해요');
    const photo = await uploadPhoto(server, a, cookie);
    await reviewPhoto(server, cookie, photo, 'approved');

    const pool = valueOf<FramePoolBody>(await guestFrame(server, a));
    expect(pool).toMatchObject({ mode: 'normal', messages: [], photos: [] });
  });

  it('answers empty lists again once the Festival ended', async () => {
    const a = await registerGuest(server, '수아');
    await plantFlower(server, a, '축하해요');
    await festivalOn(server, cookie);
    expect(valueOf<FramePoolBody>(await guestFrame(server, a)).messages).toHaveLength(1);
    await changeMode(server, cookie, 'normal');
    expect(valueOf<FramePoolBody>(await guestFrame(server, a))).toMatchObject({
      mode: 'normal',
      messages: [],
    });
  });
});

describe('the venue answer', () => {
  it('carries festivalEndedAt; the guest answer does not (BR7.3)', async () => {
    const a = await registerGuest(server, '수아');
    await festivalOn(server, cookie);
    server.clock.advance(61_000);
    await changeMode(server, cookie, 'normal');

    const venue = valueOf<FramePoolBody>(await venueFrame(server, cookie));
    expect(venue.mode).toBe('normal');
    expect(typeof venue.festivalEndedAt).toBe('string');
    const guest = valueOf<FramePoolBody>(await guestFrame(server, a));
    expect('festivalEndedAt' in guest).toBe(false);
  });
});

describe('C8 failure', () => {
  it('a C8 failure makes the whole answer INTERNAL (retryable) and logs festival.frame_failed', async () => {
    const logger = createCapturingLogger();
    const records: GardenRecordsReader = {
      listVisibleFlowers: async () => err('INTERNAL', 'test', true),
      countRecordsByGuest: async () => err('INTERNAL', 'test', true),
      countFlowers: async () => err('INTERNAL', 'test', true),
    };
    const photos: PhotosReader = {
      listApprovedPhotos: async () => ({ ok: true, value: [] }),
      countPhotosByGuest: async () => ({ ok: true, value: {} }),
    };
    const frames = createFrameService({
      gardenState: server.composed.u3.gardenState,
      records,
      photos,
      clock: new ManualClock(),
      logger,
    });
    await festivalOn(server, cookie);
    const answer = await frames.guestPool();
    expect(answer.ok).toBe(false);
    if (!answer.ok) expect(answer.error).toMatchObject({ code: 'INTERNAL', retryable: true });
    expect(logger.find('festival.frame_failed')[0]?.obj).toMatchObject({
      who: 'guest',
      code: 'INTERNAL',
    });
    expect(errorCodeOf(await guestFrame(server, null))).toBe('NO_CREDENTIAL');
  });
});
