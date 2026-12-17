// BR1.3, BR1.4, BR1.10: one round of the celebration frame.
import { describe, expect, it } from 'vitest';
import {
  buildRound,
  emptyCycle,
  itemId,
  shuffle,
  withoutMessage,
  type FrameMessage,
  type FramePhoto,
} from '../../domain/frame-round';

const NOW = Date.parse('2027-02-27T03:00:00.000Z');
const FAR = '2027-02-27T04:00:00.000Z';
/** Keeps the order (j = i for every step of the shuffle). */
const keep = () => 0.999999;

const messages = (n: number, prefix = 'm'): FrameMessage[] =>
  Array.from({ length: n }, (_, i) => ({
    messageId: `${prefix}${i + 1}`,
    nickname: '수아',
    text: `${i + 1}`,
  }));
const photos = (n: number, urlExpiresAt = FAR): FramePhoto[] =>
  Array.from({ length: n }, (_, i) => ({
    photoId: `p${i + 1}`,
    nickname: '민준',
    url: `https://store.test/p${i + 1}`,
    urlExpiresAt,
  }));
const ids = (items: ReturnType<typeof buildRound>['items']) => items.map(itemId);
const round = (m: FrameMessage[], p: FramePhoto[], cycle = emptyCycle()) =>
  buildRound({ messages: m, photos: p }, cycle, { random: keep, nowMs: NOW });

describe('buildRound', () => {
  it('puts a message, then a photo, in turn', () => {
    expect(ids(round(messages(3), photos(3)).items)).toEqual(['m1', 'p1', 'm2', 'p2', 'm3', 'p3']);
  });

  it('never goes over 36 items, also with 37 messages and 37 photos', () => {
    expect(round(messages(37), photos(37)).items).toHaveLength(36);
    expect(round(messages(35), []).items).toHaveLength(35);
    expect(round(messages(37), []).items).toHaveLength(36);
  });

  it('repeats photos from the start when they run out while messages are left, never the same twice in a row', () => {
    const built = round(messages(5), photos(2));
    expect(ids(built.items)).toEqual(['m1', 'p1', 'm2', 'p2', 'm3', 'p1', 'm4', 'p2', 'm5']);
    const one = round(messages(3), photos(1));
    expect(ids(one.items)).toEqual(['m1', 'p1', 'm2', 'p1', 'm3']);
  });

  it('continues with unseen photos alone once the messages run out', () => {
    expect(ids(round(messages(1), photos(3)).items)).toEqual(['m1', 'p1', 'p2', 'p3']);
    expect(ids(round([], photos(2)).items)).toEqual(['p1', 'p2']);
  });

  it('starts the next round with what this cycle has not shown yet', () => {
    const first = round(messages(40), []);
    expect(first.items).toHaveLength(36);
    const second = round(messages(40), [], first.cycle);
    expect(ids(second.items)).toEqual(['m37', 'm38', 'm39', 'm40']);
  });

  it('starts a new cycle, shuffled again, when everything was shown', () => {
    const first = round(messages(2), photos(1));
    const second = round(messages(2), photos(1), first.cycle);
    expect(ids(second.items)).toEqual(['m1', 'p1', 'm2']);
    expect(second.cycle.shownMessageIds.size).toBe(2);
  });

  it('leaves out photos whose URL closes before the round could end (BR1.4)', () => {
    const soon = photos(1, '2027-02-27T03:02:00.000Z');
    const later = [{ ...photos(1)[0], photoId: 'p9' } as FramePhoto];
    expect(ids(round(messages(1), [...soon, ...later]).items)).toEqual(['m1', 'p9']);
  });

  it('returns no items for an empty pool (the screen draws no frame, BR1.8)', () => {
    expect(round([], []).items).toEqual([]);
  });

  it('shuffles with the random function it is given, so two screens differ (BR1.10)', () => {
    const list = messages(6);
    let seed = 1;
    const lcg = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const a = buildRound({ messages: list, photos: [] }, emptyCycle(), {
      random: keep,
      nowMs: NOW,
    });
    const b = buildRound({ messages: list, photos: [] }, emptyCycle(), { random: lcg, nowMs: NOW });
    expect(ids(b.items).sort()).toEqual(ids(a.items).sort());
    expect(ids(b.items)).not.toEqual(ids(a.items));
    expect(shuffle([1, 2, 3], keep)).toEqual([1, 2, 3]);
  });

  it('withoutMessage drops one message from a pool', () => {
    const pool = { messages: messages(2), photos: [] };
    expect(withoutMessage(pool, 'm1').messages.map((m) => m.messageId)).toEqual(['m2']);
  });
});
