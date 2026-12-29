// US7.2 Memory Garden 보기, screen side of the Given/When/Then (stories.md AC7.2.1, AC7.2.2;
// rules.md BR2.2, BR2.3). Written before the U7 implementation (code generation plan Step 12):
// U4's, U5's and U7's real dock buttons on the same fake C4 slots, as a guest sees the dock.
import { act } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ok, type Result } from '@contracts/common';
import type { VisibleFlower } from '@contracts/garden-records-read';
import { registerU7GuestPieces } from '../../../client/register-guest-pieces';
import { MEMORY_ART } from '../../../client/memory-art-slots';
import {
  createFakeHost,
  createFakeSlots,
  MEMORY,
  NORMAL,
  pressDock,
  visibleDock,
  type FakeSlots,
} from '../fake-slots';
import { registerU4GuestPieces, registerU5GuestPieces } from '../other-unit-pieces';

const myFlower: VisibleFlower = {
  flowerId: 'f-mine',
  spotId: 't10-5',
  tileX: 10,
  tileY: 5,
  nickname: '나',
  plantedAt: '2027-02-27T03:00:00.000Z',
  message: null,
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

type FlowerList = { flowers: VisibleFlower[]; myFlowerId: string | null; writable: boolean };

function setUp(list: Promise<Result<FlowerList>>) {
  const slots: FakeSlots = createFakeSlots();
  const u4 = registerU4GuestPieces(slots, {
    api: {
      list: () => list,
      plant: async () => ({
        ok: false,
        error: { code: 'MODE_CLOSED', retryable: false, message: '' },
      }),
      writeMessage: async () => ({
        ok: false,
        error: { code: 'MODE_CLOSED', retryable: false, message: '' },
      }),
    },
  });
  if (!u4.ok || !u4.value) throw new Error('U4 did not register');
  const u5 = registerU5GuestPieces(slots, {
    api: {
      list: async () => ok({ photos: [], myPendingCount: 0 }),
      upload: async () => ({
        ok: false,
        error: { code: 'MODE_CLOSED', retryable: false, message: '' },
      }),
    },
    prep: {
      check: () => ({ ok: true }) as never,
      prepare: async () => ({
        ok: false,
        error: { code: 'UNREADABLE', retryable: false, message: '' },
      }),
    },
  });
  if (!u5.ok) throw new Error('U5 did not register');
  const u7 = registerU7GuestPieces(slots, { art: MEMORY_ART, reload: false });
  if (!u7.ok) throw new Error('U7 did not register');
  return { slots, flowers: u4.value.store };
}

const labels = (slots: FakeSlots, state = MEMORY) => visibleDock(slots, state).map((b) => b.label);

describe('US7.2 Memory Garden 보기 (screen)', () => {
  it('AC7.2.1 Given memory and a guest with a flower, Then the dock shows 전체 보기, 내 꽃 보기 and no write button', async () => {
    const { slots, flowers } = setUp(
      Promise.resolve(ok({ flowers: [myFlower], myFlowerId: 'f-mine', writable: false })),
    );
    await act(() => flowers.load());
    expect(labels(slots)).toEqual(['전체 보기', '내 꽃 보기', '꽃 구경']);
    expect(labels(slots).some((l) => l.includes('심기') || l.includes('올리기'))).toBe(false);
  });

  it('AC7.2.1 Given memory and a guest without a flower, Then there is no 내 꽃 보기', async () => {
    const { slots, flowers } = setUp(
      Promise.resolve(ok({ flowers: [myFlower], myFlowerId: null, writable: false })),
    );
    await act(() => flowers.load());
    expect(labels(slots)).toEqual(['전체 보기', '꽃 구경']);
  });

  it('AC7.2.1 Given memory, When the flower list has not arrived yet, Then 내 꽃 보기 is missing and appears once it arrives', async () => {
    const list = deferred<Result<FlowerList>>();
    const { slots, flowers } = setUp(list.promise);
    const loading = flowers.load();
    expect(labels(slots)).toEqual(['전체 보기', '꽃 구경']);
    list.resolve(ok({ flowers: [myFlower], myFlowerId: 'f-mine', writable: false }));
    await act(() => loading);
    expect(labels(slots)).toEqual(['전체 보기', '내 꽃 보기', '꽃 구경']);
  });

  it('AC7.2.2 Given the normal garden, Then 전체 보기 is not there and the photos dock is not there', async () => {
    const { slots, flowers } = setUp(
      Promise.resolve(ok({ flowers: [], myFlowerId: null, writable: true })),
    );
    await act(() => flowers.load());
    const normal = labels(slots, NORMAL);
    expect(normal).not.toContain('전체 보기');
    expect(normal).not.toContain('사진 올리기');
    expect(normal).not.toContain('사진 보기');
  });

  it('BR2.2 When 전체 보기 is pressed, Then the garden shows whole and the button reads 내 자리로; pressed again, back to following', () => {
    const { slots } = setUp(
      Promise.resolve(ok({ flowers: [], myFlowerId: null, writable: false })),
    );
    const host = createFakeHost();
    slots.layers.find((l) => l.id === 'memory')?.attach(host);
    pressDock(slots, 'whole-view');
    expect(host.wholeGarden).toEqual([true]);
    expect(visibleDock(slots, MEMORY).find((b) => b.id === 'whole-view')?.label).toBe('내 자리로');
    pressDock(slots, 'whole-view');
    expect(host.wholeGarden).toEqual([true, false]);
    expect(visibleDock(slots, MEMORY).find((b) => b.id === 'whole-view')?.label).toBe('전체 보기');
  });
});
