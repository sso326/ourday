// C4 and C5 as U6 uses them (plan Step 13): one garden layer (FestivalLayer) and one realtime
// subscription (FestivalRealtime, messageHidden) in the guest app, never twice under the same
// id, and one admin tab "모드". Kept with the screen tests because the pieces are browser
// code (they need the DOM types and jsdom).
import { describe, expect, it } from 'vitest';
import { MODE_TAB } from '../../client/admin/mode-tab';
import { ModeTab } from '../../client/admin/ModeTab';
import {
  LAYER_ID,
  registerU6GuestPieces,
  SUBSCRIPTION_ID,
} from '../../client/register-guest-pieces';
import { createFakeFestivalApi } from './fake-api';
import { createFakeSlots } from './fake-slots';

describe('C4 guest pieces', () => {
  it('registers one garden layer "festival" with an overlay, and no dock button or sheet', () => {
    const slots = createFakeSlots();
    const registered = registerU6GuestPieces(slots, { api: createFakeFestivalApi().api });
    expect(registered.ok).toBe(true);
    expect(slots.layers.map((l) => l.id)).toEqual([LAYER_ID]);
    expect(LAYER_ID).toBe('festival');
    expect(slots.layers[0]?.overlay).toBeTypeOf('function');
    expect(slots.dockButtons).toEqual([]);
    expect(slots.sheets).toEqual([]);
  });

  it('registers one realtime subscription for messageHidden only', () => {
    const slots = createFakeSlots();
    registerU6GuestPieces(slots, { api: createFakeFestivalApi().api });
    expect(slots.subscriptions.map((s) => s.id)).toEqual([SUBSCRIPTION_ID]);
    expect(slots.subscriptions[0]?.types).toEqual(['messageHidden']);
  });

  it('a second registration is refused with DUPLICATE_ID and adds nothing', () => {
    const slots = createFakeSlots();
    expect(registerU6GuestPieces(slots, { api: createFakeFestivalApi().api }).ok).toBe(true);
    const again = registerU6GuestPieces(slots, { api: createFakeFestivalApi().api });
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.error.code).toBe('DUPLICATE_ID');
    expect(slots.layers).toHaveLength(1);
    expect(slots.subscriptions).toHaveLength(1);
  });
});

describe('C5 admin tab', () => {
  it('is the tab "모드" with id mode, after messages, photos and guests (order 60)', () => {
    expect(MODE_TAB).toMatchObject({ id: 'mode', label: '모드', order: 60 });
    expect(MODE_TAB.component).toBe(ModeTab);
  });
});
