// rules.md BR2.2; frontend-components.md: the 전체 보기 button, and Step 10a (flower focus
// from the whole-garden view, contract/u7-flower-focus).
import { describe, expect, it } from 'vitest';
import { ok } from '@contracts/common';
import type { VisibleFlower } from '@contracts/garden-records-read';
import { registerU7GuestPieces } from '../../client/register-guest-pieces';
import { WHOLE_VIEW_BUTTON_ID, WHOLE_VIEW_BUTTON_ORDER } from '../../client/whole-view-button';
import { PLANNED_MEMORY_ART } from './art-slots';
import {
  createFakeHost,
  createFakeSlots,
  FESTIVAL,
  MEMORY,
  NORMAL,
  pressDock,
  visibleDock,
  type FakeHost,
  type FakeSlots,
} from './fake-slots';
import { GuestCamera, registerU4GuestPieces, type CameraDriver } from './other-unit-pieces';

function setUp(host: FakeHost | null = createFakeHost()) {
  const slots = createFakeSlots();
  const pieces = registerU7GuestPieces(slots, { art: PLANNED_MEMORY_ART, reload: false });
  if (!pieces.ok) throw new Error(pieces.error.code);
  const layer = slots.layers.find((l) => l.id === 'memory');
  if (host && layer) layer.attach(host);
  pieces.value.layer.setGardenState(MEMORY);
  return { slots, pieces: pieces.value, layer };
}

const label = (slots: FakeSlots) =>
  visibleDock(slots, MEMORY).find((b) => b.id === WHOLE_VIEW_BUTTON_ID)?.label;

describe('whole-view button', () => {
  it('is registered with order 30 and shows in memory only', () => {
    const { slots } = setUp();
    const button = slots.dockButtons.find((b) => b.id === WHOLE_VIEW_BUTTON_ID);
    expect(button?.order).toBe(WHOLE_VIEW_BUTTON_ORDER);
    expect(WHOLE_VIEW_BUTTON_ORDER).toBe(30);
    expect(button?.visibleWhen(MEMORY)).toBe(true);
    expect(button?.visibleWhen(NORMAL)).toBe(false);
    expect(button?.visibleWhen(FESTIVAL)).toBe(false);
  });

  it('toggles the whole garden and its name', () => {
    const host = createFakeHost();
    const { slots, pieces } = setUp(host);
    pressDock(slots, WHOLE_VIEW_BUTTON_ID);
    expect(host.wholeGarden).toEqual([true]);
    expect(label(slots)).toBe('내 자리로');
    expect(pieces.wholeView.isOn()).toBe(true);
    pressDock(slots, WHOLE_VIEW_BUTTON_ID);
    expect(host.wholeGarden).toEqual([true, false]);
    expect(label(slots)).toBe('전체 보기');
  });

  it('does nothing on a host without showWholeGarden, or with no garden view', () => {
    const older = createFakeHost({ withWhole: false });
    const first = setUp(older);
    pressDock(first.slots, WHOLE_VIEW_BUTTON_ID);
    expect(label(first.slots)).toBe('전체 보기');
    const none = setUp(null);
    pressDock(none.slots, WHOLE_VIEW_BUTTON_ID);
    expect(none.pieces.wholeView.isOn()).toBe(false);
  });

  it('reads 전체 보기 again when the garden view goes away', () => {
    const host = createFakeHost();
    const { slots, layer } = setUp(host);
    pressDock(slots, WHOLE_VIEW_BUTTON_ID);
    layer?.detach?.();
    expect(label(slots)).toBe('전체 보기');
  });

  it('gives the following back when the mode leaves memory', () => {
    const host = createFakeHost();
    const { slots, pieces } = setUp(host);
    pressDock(slots, WHOLE_VIEW_BUTTON_ID);
    pieces.layer.setGardenState(NORMAL);
    expect(host.wholeGarden).toEqual([true, false]);
    expect(pieces.wholeView.isOn()).toBe(false);
  });

  it('stops at the first refusal when an id is taken', () => {
    const slots = createFakeSlots();
    slots.registerGardenLayer({
      id: 'memory',
      attach: () => () => ({ handled: false, walk: true }),
    });
    const result = registerU7GuestPieces(slots, { reload: false });
    expect(result.ok).toBe(false);
    expect(slots.dockButtons).toEqual([]);
  });
});

describe('Step 10a: 내 꽃 보기 from the whole-garden view (U1 camera rules behind the host)', () => {
  it('goes to the flower and comes back to the whole garden once the avatar walks; the button keeps 내 자리로', async () => {
    const moves: string[] = [];
    const driver: CameraDriver = {
      followSelf: (zoom) => void moves.push(`follow@${zoom}`),
      holdOn: (centre, zoom) =>
        void moves.push(`hold ${centre.x},${centre.y}@${zoom < 1 ? 'fit' : zoom}`),
      moveTo: (point, zoom) => void moves.push(`move ${point.x},${point.y}@${zoom}`),
      screen: () => ({ width: 390, height: 844 }),
    };
    const camera = new GuestCamera(driver);
    camera.start();
    const host = createFakeHost();
    host.showWholeGarden = (on) => camera.showWholeGarden(on);
    host.focusTile = (tile) => camera.focus({ x: tile.x * 32 + 16, y: tile.y * 32 + 16 });

    const slots = createFakeSlots();
    const flower: VisibleFlower = {
      flowerId: 'f-mine',
      spotId: 't10-5',
      tileX: 10,
      tileY: 5,
      nickname: '나',
      plantedAt: '2027-02-27T03:00:00.000Z',
      message: null,
    };
    const u4 = registerU4GuestPieces(slots, {
      api: {
        list: async () => ok({ flowers: [flower], myFlowerId: 'f-mine', writable: false }),
        plant: async () => ok({ flower, alreadyPlanted: true }),
        writeMessage: async () => ok({ messageId: 'm', text: '' }),
      },
    });
    if (!u4.ok || !u4.value) throw new Error('U4 did not register');
    await u4.value.store.load();
    const u7 = registerU7GuestPieces(slots, { art: PLANNED_MEMORY_ART, reload: false });
    if (!u7.ok) throw new Error('U7 did not register');
    for (const layer of slots.layers) layer.attach(host);
    u7.value.layer.setGardenState(MEMORY);

    pressDock(slots, WHOLE_VIEW_BUTTON_ID);
    expect(moves.at(-1)).toMatch(/^hold .*@fit$/);
    pressDock(slots, 'flowers');
    expect(moves.at(-1)).toBe('move 336,176@2');
    expect(camera.isWholeGarden()).toBe(true);
    expect(label(slots)).toBe('내 자리로');
    camera.selfWalking();
    expect(moves.at(-1)).toMatch(/^hold .*@fit$/);
    expect(u7.value.wholeView.isOn()).toBe(true);
    expect(label(slots)).toBe('내 자리로');
  });
});
