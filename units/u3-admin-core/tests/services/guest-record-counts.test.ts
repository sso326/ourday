import { afterEach, describe, expect, it, vi } from 'vitest';
import { err, ok } from '@contracts/common';
import { createGuestRecordCountRegistry } from '../../server/console/guest-record-counts';
import { createCapturingLogger } from '../support/capturing-logger';

const GUESTS = ['g1', 'g2'];

describe('guest record-count columns (BR5.4)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('marks only the failing column unknown and keeps the others', async () => {
    const logger = createCapturingLogger();
    const registry = createGuestRecordCountRegistry({ logger });
    registry.registerGuestRecordCount({
      id: 'flowers',
      order: 40,
      label: '꽃',
      countByGuest: async () => ok({ g1: 3 }),
    });
    registry.registerGuestRecordCount({
      id: 'photos',
      order: 50,
      label: '사진',
      countByGuest: async () => err('INTERNAL', 'down', true),
    });
    expect(await registry.countAll(GUESTS)).toEqual({
      columns: [
        { id: 'flowers', label: '꽃' },
        { id: 'photos', label: '사진' },
      ],
      counts: { flowers: { g1: 3, g2: 0 }, photos: null },
      partial: true,
    });
    expect(logger.lines[0]?.obj).toMatchObject({
      event: 'admin.record_count_failed',
      columnId: 'photos',
    });
  });

  it('treats a column that has not answered within 5 seconds as unknown', async () => {
    vi.useFakeTimers();
    const registry = createGuestRecordCountRegistry();
    registry.registerGuestRecordCount({
      id: 'messages',
      order: 40,
      label: '메시지',
      countByGuest: () => new Promise(() => undefined),
    });
    registry.registerGuestRecordCount({
      id: 'flowers',
      order: 30,
      label: '꽃',
      countByGuest: async () => ok({}),
    });
    const pending = registry.countAll(GUESTS);
    await vi.advanceTimersByTimeAsync(4_999);
    let settled = false;
    void pending.then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toMatchObject({
      counts: { flowers: { g1: 0, g2: 0 }, messages: null },
      partial: true,
    });
  });

  it('treats a throwing column and a non-count value as unknown, never as 0', async () => {
    const registry = createGuestRecordCountRegistry();
    registry.registerGuestRecordCount({
      id: 'a',
      order: 1,
      label: 'A',
      countByGuest: () => Promise.reject(new Error('boom')),
    });
    registry.registerGuestRecordCount({
      id: 'b',
      order: 2,
      label: 'B',
      countByGuest: async () => ok({ g1: -1 }),
    });
    expect(await registry.countAll(GUESTS)).toMatchObject({
      counts: { a: null, b: null },
      partial: true,
    });
  });

  it('honours a shorter configured timeout', async () => {
    vi.useFakeTimers();
    const registry = createGuestRecordCountRegistry({ timeoutMs: 100 });
    registry.registerGuestRecordCount({
      id: 'slow',
      order: 1,
      label: 'S',
      countByGuest: () => new Promise(() => undefined),
    });
    const pending = registry.countAll(GUESTS);
    await vi.advanceTimersByTimeAsync(100);
    expect((await pending).partial).toBe(true);
  });

  it('refuses a registration without a count function', () => {
    const registry = createGuestRecordCountRegistry();
    const bad = { id: 'x', order: 1, label: 'X' } as unknown as Parameters<
      typeof registry.registerGuestRecordCount
    >[0];
    expect(registry.registerGuestRecordCount(bad)).toMatchObject({
      ok: false,
      error: { code: 'INVALID_REGISTRATION' },
    });
  });
});
