import { describe, expect, it } from 'vitest';
import { ok } from './common';
import {
  FLOWER_SPOT_COUNT,
  visibleFlowerSchema,
  type GardenRecordsReader,
  type VisibleFlower,
} from './garden-records-read';

const FLOWER: VisibleFlower = {
  flowerId: 'flower-1',
  spotId: 't17-12',
  tileX: 17,
  tileY: 12,
  nickname: '민지',
  plantedAt: '2027-01-05T03:00:00.000Z',
  message: { messageId: 'message-1', text: '축하해요 🌷' },
};

describe('C8 garden records read (owner U4)', () => {
  it('accepts the C8 VisibleFlower shape, with or without a message', () => {
    expect(visibleFlowerSchema.parse(FLOWER)).toEqual(FLOWER);
    const hidden = { ...FLOWER, message: null };
    expect(visibleFlowerSchema.parse(hidden)).toEqual(hidden);
  });

  it('strips fields it does not know, so a hidden flag or other data never rides along', () => {
    const parsed = visibleFlowerSchema.parse({
      ...FLOWER,
      guestId: 'guest-minji',
      message: { ...FLOWER.message, hidden: true, hiddenBy: 'admin-1' },
    });
    expect(parsed).toEqual(FLOWER);
    expect(Object.keys(parsed)).not.toContain('guestId');
    expect(Object.keys(parsed.message ?? {})).toEqual(['messageId', 'text']);
  });

  it('refuses a flower without its place or with a broken time', () => {
    const { spotId: _spotId, ...noSpot } = FLOWER;
    expect(visibleFlowerSchema.safeParse(noSpot).success).toBe(false);
    expect(visibleFlowerSchema.safeParse({ ...FLOWER, tileX: 1.5 }).success).toBe(false);
    expect(visibleFlowerSchema.safeParse({ ...FLOWER, plantedAt: '어제' }).success).toBe(false);
  });

  it('needs the message to be present as null rather than left out', () => {
    const { message: _message, ...noMessage } = FLOWER;
    expect(visibleFlowerSchema.safeParse(noMessage).success).toBe(false);
  });

  it('fixes the number of flower spots at 360 (FR5.4, AC4.1.4)', () => {
    expect(FLOWER_SPOT_COUNT).toBe(360);
  });

  it('lets a reader answer with Result values only (never throws)', async () => {
    const reader: GardenRecordsReader = {
      listVisibleFlowers: async () => ok([FLOWER]),
      countRecordsByGuest: async (guestIds) =>
        ok(Object.fromEntries(guestIds.map((id) => [id, 0]))),
      countFlowers: async () => ok({ planted: 1, spots: FLOWER_SPOT_COUNT }),
    };
    expect(await reader.listVisibleFlowers()).toEqual({ ok: true, value: [FLOWER] });
    expect(await reader.countRecordsByGuest(['guest-a'])).toEqual({
      ok: true,
      value: { 'guest-a': 0 },
    });
    expect(await reader.countFlowers()).toEqual({ ok: true, value: { planted: 1, spots: 360 } });
  });
});
