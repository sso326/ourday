// BR1.4, BR1.5, BR1.8: when the frame reads again, resumes and skips.
import { describe, expect, it } from 'vitest';
import type { FrameItem } from '../../domain/frame-round';
import {
  isAccessError,
  isPlayable,
  mayReadAgain,
  nextPlayableIndex,
  nextReadWhenEmptyMs,
  resumeNeedsNewRound,
} from '../../domain/frame-timing';

const NOW = Date.parse('2027-02-27T03:00:00.000Z');
const msg = (id: string): FrameItem => ({
  kind: 'message',
  messageId: id,
  nickname: '수',
  text: id,
});
const pic = (id: string, closesInMs: number): FrameItem => ({
  kind: 'photo',
  photoId: id,
  nickname: '민',
  url: `https://store.test/${id}`,
  urlExpiresAt: new Date(NOW + closesInMs).toISOString(),
});

describe('frame timing', () => {
  it('reads again only after 30 s, and always when nothing was read yet', () => {
    expect(mayReadAgain(null, NOW)).toBe(true);
    expect(mayReadAgain(NOW - 29_999, NOW)).toBe(false);
    expect(mayReadAgain(NOW - 30_000, NOW)).toBe(true);
  });

  it('a resumed round older than 4 minutes is replaced', () => {
    expect(resumeNeedsNewRound(NOW - 239_999, NOW)).toBe(false);
    expect(resumeNeedsNewRound(NOW - 240_000, NOW)).toBe(true);
  });

  it('a photo plays only with 8 s or more left on its URL; messages always play', () => {
    expect(isPlayable(pic('p', 8_000), NOW)).toBe(true);
    expect(isPlayable(pic('p', 7_999), NOW)).toBe(false);
    expect(isPlayable(msg('m'), NOW)).toBe(true);
  });

  it('skips photos that close too soon or failed to load', () => {
    const items = [msg('m1'), pic('p1', 5_000), pic('p2', 60_000), msg('m2')];
    expect(nextPlayableIndex(items, 1, NOW)).toBe(2);
    expect(nextPlayableIndex(items, 1, NOW, new Set(['p2']))).toBe(3);
    expect(nextPlayableIndex(items, 4, NOW)).toBeNull();
  });

  it('waits 30 s before reading again when there is nothing to show', () => {
    expect(nextReadWhenEmptyMs()).toBe(30_000);
  });

  it('knows the access errors that hide the frame', () => {
    for (const code of ['NO_CREDENTIAL', 'CREDENTIAL_REVOKED', 'NOT_ADMIN', 'SESSION_EXPIRED'])
      expect(isAccessError(code)).toBe(true);
    expect(isAccessError('INTERNAL')).toBe(false);
    expect(isAccessError('NETWORK')).toBe(false);
  });
});
