// The frame list service with C2, C8 and C9 stand-ins built from the contracts
// (BR1.1, BR1.2, BR1.7, BR7.3).
import { describe, expect, it } from 'vitest';
import { err, ok, type Result } from '@contracts/common';
import type { VisibleFlower } from '@contracts/garden-records-read';
import type { GardenState } from '@contracts/garden-state';
import type { ApprovedPhoto } from '@contracts/photos-read';
import { createFrameService } from '../../server/frame-service';
import { createCapturingLogger } from '../support/capturing-logger';
import { ManualClock } from '../support/manual-clock';

const STATE: GardenState = {
  mode: 'festival',
  photoUploadsOpen: true,
  modeChangedAt: '2027-02-27T03:00:00.000Z',
  undoableUntil: null,
  festivalEndedAt: '2027-02-27T02:00:00.000Z',
  weddingInfo: {
    weddingDate: '2027-02-27',
    venueName: '예식장',
    invitationUrl: 'https://invitation.test',
    retentionUntil: '2028-02-27',
    deletionContact: '연락처',
  },
};

const flower = (id: string, message: string | null): VisibleFlower => ({
  flowerId: `f-${id}`,
  spotId: 't1-1',
  tileX: 1,
  tileY: 1,
  nickname: `손님${id}`,
  plantedAt: '2027-02-27T01:00:00.000Z',
  message: message === null ? null : { messageId: `m-${id}`, text: message },
});

const photo = (id: string): ApprovedPhoto => ({
  photoId: id,
  nickname: '민준',
  approvedAt: '2027-02-27T01:00:00.000Z',
  url: `https://store.test/${id}?sig=1`,
  urlExpiresAt: '2027-02-27T03:15:00.000Z',
});

function setup(options: {
  state?: Result<GardenState>;
  flowers?: Result<VisibleFlower[]>;
  photos?: Result<ApprovedPhoto[]>;
}) {
  const logger = createCapturingLogger();
  const calls = { flowers: 0, photos: 0 };
  const service = createFrameService({
    gardenState: { getGardenState: async () => options.state ?? ok(STATE) },
    records: {
      listVisibleFlowers: async () => {
        calls.flowers += 1;
        return options.flowers ?? ok([]);
      },
    },
    photos: {
      listApprovedPhotos: async () => {
        calls.photos += 1;
        return options.photos ?? ok([]);
      },
    },
    clock: new ManualClock(),
    logger,
  });
  return { service, logger, calls };
}

describe('createFrameService', () => {
  it('lists flowers with a message only, as messageId, nickname and text', async () => {
    const { service } = setup({ flowers: ok([flower('1', '축하해요'), flower('2', null)]) });
    const pool = await service.guestPool();
    expect(pool.ok && pool.value.messages).toEqual([
      { messageId: 'm-1', nickname: '손님1', text: '축하해요' },
    ]);
  });

  it('lists approved photos without approvedAt', async () => {
    const { service } = setup({ photos: ok([photo('p1')]) });
    const pool = await service.guestPool();
    expect(pool.ok && pool.value.photos).toEqual([
      {
        photoId: 'p1',
        nickname: '민준',
        url: 'https://store.test/p1?sig=1',
        urlExpiresAt: '2027-02-27T03:15:00.000Z',
      },
    ]);
  });

  it('does not read C8 or C9 outside the Festival', async () => {
    const { service, calls } = setup({ state: ok({ ...STATE, mode: 'normal' }) });
    const pool = await service.guestPool();
    expect(pool).toEqual(
      ok({
        mode: 'normal',
        messages: [],
        photos: [],
        photosUnavailable: false,
        readAt: '2027-02-27T03:00:00.000Z',
      }),
    );
    expect(calls).toEqual({ flowers: 0, photos: 0 });
  });

  it('adds festivalEndedAt to the venue answer only', async () => {
    const { service } = setup({});
    const venue = await service.venuePool();
    const guest = await service.guestPool();
    expect(venue.ok && venue.value.festivalEndedAt).toBe('2027-02-27T02:00:00.000Z');
    expect(guest.ok && 'festivalEndedAt' in guest.value).toBe(false);
  });

  it('answers messages alone when C9 fails, and logs it without the URL', async () => {
    const { service, logger } = setup({
      flowers: ok([flower('1', '축하해요')]),
      photos: err('STORAGE_UNAVAILABLE', 'down', true),
    });
    const pool = await service.venuePool();
    expect(pool.ok && pool.value).toMatchObject({ photos: [], photosUnavailable: true });
    expect(logger.find('festival.photos_unavailable')[0]?.obj).toMatchObject({
      who: 'venue',
      code: 'STORAGE_UNAVAILABLE',
    });
  });

  it('fails as INTERNAL when C2 or C8 fails, and logs who and the code', async () => {
    const c8 = setup({ flowers: err('INTERNAL', 'db', true) });
    expect(await c8.service.guestPool()).toMatchObject({
      ok: false,
      error: { code: 'INTERNAL', retryable: true },
    });
    expect(c8.logger.find('festival.frame_failed')[0]?.obj).toEqual({
      event: 'festival.frame_failed',
      who: 'guest',
      code: 'INTERNAL',
    });
    const c2 = setup({ state: err('INTERNAL', 'db', true) });
    expect((await c2.service.venuePool()).ok).toBe(false);
    expect(c2.logger.find('festival.frame_failed')[0]?.obj).toMatchObject({ who: 'venue' });
  });

  it('never logs a message text or a nickname', async () => {
    const { service, logger } = setup({
      flowers: ok([flower('1', '비밀 문구')]),
      photos: err('STORAGE_UNAVAILABLE', 'down', true),
    });
    await service.guestPool();
    expect(logger.text()).not.toContain('비밀 문구');
    expect(logger.text()).not.toContain('손님1');
  });
});
