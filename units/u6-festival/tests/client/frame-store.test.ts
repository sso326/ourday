// The frame player (BR1.3 to BR1.8): 8-second turns, the 30-second read floor, pause and
// the 4-minute resume, swipes, hidden messages, failed photos, empty lists and errors.
import { describe, expect, it } from 'vitest';
import type { Result } from '@contracts/common';
import type { FramePool } from '../../domain/frame-round';
import { createFrameStore } from '../../client/frame-store';
import { fail, FakeTimers, message, noShuffle, ok, photo, pool, settle } from './fake-api';

function setup(answers: Array<Result<FramePool>>) {
  const timers = new FakeTimers();
  const reads: number[] = [];
  let next = 0;
  const store = createFrameStore({
    read: async () => {
      reads.push(timers.now());
      const answer = answers[Math.min(next, answers.length - 1)];
      next += 1;
      return answer ?? fail('NETWORK', true);
    },
    timers,
    random: noShuffle,
  });
  const ids = () =>
    store.getState().items.map((i) => (i.kind === 'message' ? i.messageId : i.photoId));
  const current = () => {
    const item = store.getState().items[store.getState().index];
    return item ? (item.kind === 'message' ? item.messageId : item.photoId) : null;
  };
  return { timers, store, reads, ids, current };
}

const twoMessages = ok(pool({ messages: [message('m1'), message('m2')] }));

describe('createFrameStore', () => {
  it('plays the round in 8-second turns, a message then a photo', async () => {
    const t = setup([
      ok(pool({ messages: [message('m1'), message('m2')], photos: [photo('p1')] })),
    ]);
    t.store.start();
    await settle();
    expect(t.ids()).toEqual(['m1', 'p1', 'm2']);
    expect(t.current()).toBe('m1');
    t.timers.advance(7_999);
    expect(t.current()).toBe('m1');
    t.timers.advance(1);
    expect(t.current()).toBe('p1');
  });

  it('reuses the last list at a round end within 30 s, and reads again after', async () => {
    const t = setup([twoMessages]);
    t.store.start();
    await settle();
    t.timers.advance(16_000); // end of the first round (2 x 8 s)
    await settle();
    expect(t.reads).toHaveLength(1);
    t.timers.advance(16_000); // 32 s: the next round end reads again
    await settle();
    expect(t.reads).toHaveLength(2);
  });

  it('pause stops the turns; resume goes on, or starts a new round after 4 minutes', async () => {
    const t = setup([twoMessages]);
    t.store.start();
    await settle();
    t.store.pause();
    t.timers.advance(60_000);
    expect(t.current()).toBe('m1');
    t.store.resume();
    t.timers.advance(8_000);
    expect(t.current()).toBe('m2');
    t.store.pause();
    t.timers.advance(4 * 60_000);
    t.store.resume();
    await settle();
    expect(t.reads).toHaveLength(2);
    expect(t.store.getState()).toMatchObject({ status: 'playing', paused: false });
  });

  it('swipes move within the round', async () => {
    const t = setup([ok(pool({ messages: [message('m1'), message('m2'), message('m3')] }))]);
    t.store.start();
    await settle();
    t.store.next();
    expect(t.current()).toBe('m2');
    t.store.previous();
    t.store.previous();
    expect(t.current()).toBe('m3');
  });

  it('a hidden message leaves the list and the screen at once, also when it is showing', async () => {
    const t = setup([twoMessages]);
    t.store.start();
    await settle();
    t.store.hideMessage('m1');
    expect(t.ids()).toEqual(['m2']);
    expect(t.current()).toBe('m2');
    t.timers.advance(8_000); // round end: the reused list no longer has m1
    expect(t.ids()).not.toContain('m1');
  });

  it('a photo that fails to load is passed over without an error', async () => {
    const t = setup([
      ok(pool({ messages: [message('m1'), message('m2')], photos: [photo('p1')] })),
    ]);
    t.store.start();
    await settle();
    t.timers.advance(8_000);
    expect(t.current()).toBe('p1');
    t.store.photoFailed('p1');
    expect(t.current()).toBe('m2');
  });

  it('nothing to show: status empty and the next read 30 s later', async () => {
    const t = setup([ok(pool()), twoMessages]);
    t.store.start();
    await settle();
    expect(t.store.getState().status).toBe('empty');
    t.timers.advance(29_999);
    await settle();
    expect(t.reads).toHaveLength(1);
    t.timers.advance(1);
    await settle();
    expect(t.store.getState().status).toBe('playing');
  });

  it('a failed read keeps the last list; an access error hides the frame and stops', async () => {
    const t = setup([twoMessages, fail('NETWORK', true), fail('NO_CREDENTIAL')]);
    t.store.start();
    await settle();
    t.timers.advance(32_000);
    await settle();
    expect(t.store.getState().status).toBe('playing');
    expect(t.ids()).toEqual(['m1', 'm2']);
    t.timers.advance(32_000);
    await settle();
    expect(t.store.getState()).toMatchObject({ status: 'denied', deniedCode: 'NO_CREDENTIAL' });
    t.timers.advance(120_000);
    await settle();
    expect(t.reads).toHaveLength(3);
  });

  it('catch-up reads again at once; stop clears everything', async () => {
    const t = setup([twoMessages]);
    t.store.start();
    await settle();
    t.store.catchUp();
    await settle();
    expect(t.reads).toHaveLength(2);
    t.store.stop();
    expect(t.store.getState().status).toBe('idle');
    expect(t.timers.size).toBe(0);
  });
});
