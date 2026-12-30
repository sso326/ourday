// C4 pieces U4 registers in the guest app (dock button, two sheets, garden layer,
// realtime subscription), each once; nothing when INT-001 is not approved (BR7.1).
// Written before the U4 implementation (plan Step 10). Lives under tests/client because
// it loads U4 screen pieces (DOM code stays out of the Node typecheck), like U1's C4 test.
import { describe, expect, it } from 'vitest';
import { registerU4GuestPieces } from '../../client/register-guest-pieces';
import { createFakeFlowersApi } from './fake-api';
import { APPROVED_ASSETS, createFakeSlots } from './fake-slots';

const NORMAL = { mode: 'normal' } as Parameters<
  ReturnType<typeof createFakeSlots>['dockButtons'][number]['visibleWhen']
>[0];
const MEMORY = { ...NORMAL, mode: 'memory' } as typeof NORMAL;

describe('C4 pieces registered by U4', () => {
  it('reserves the browse shortcut for memory mode, the plant sheet and flower card, one garden layer and one subscription', () => {
    const slots = createFakeSlots();
    expect(registerU4GuestPieces(slots, { api: createFakeFlowersApi().api }).ok).toBe(true);
    expect(slots.dockButtons.map((b) => b.id)).toEqual(['flowers', 'flower-browse']);
    expect(slots.dockButtons[1]).toMatchObject({ label: '꽃 구경', order: 41, opensSheet: 'flower-browse', rooms: ['garden'] });
    expect(slots.dockButtons[1]?.visibleWhen(NORMAL)).toBe(false);
    expect(slots.dockButtons[1]?.visibleWhen({...NORMAL,mode:'festival'})).toBe(false);
    expect(slots.dockButtons[1]?.visibleWhen(MEMORY)).toBe(true);
    expect(slots.sheets.map((s) => s.id).sort()).toEqual([
      'flower-browse',
      'flower-card',
      'flower-plant',
    ]);
    expect(slots.layers.map((l) => l.id)).toEqual(['flowers']);
    expect(slots.subscriptions.map((s) => s.id)).toEqual(['flowers']);
  });

  it('uses the approved flower picture, one frame (tulip), for the dock button icon', () => {
    const slots = createFakeSlots();
    registerU4GuestPieces(slots, { api: createFakeFlowersApi().api });
    expect(slots.dockButtons[0]).toMatchObject({
      label: '꽃 심기',
      icon: 'INT-001',
      iconFrame: { index: 0, size: 32 },
    });
  });

  it('subscribes to the four flower messages and the garden state change', () => {
    const slots = createFakeSlots();
    registerU4GuestPieces(slots, { api: createFakeFlowersApi().api });
    expect([...(slots.subscriptions[0]?.types ?? [])].sort()).toEqual([
      'flowerPlanted',
      'gardenStateChanged',
      'messageHidden',
      'messageShown',
      'messageUpdated',
    ]);
  });

  it('hides the dock button in Memory Garden from a guest without a flower (BR7.1, U7 BR2.2)', () => {
    const slots = createFakeSlots();
    registerU4GuestPieces(slots, { api: createFakeFlowersApi().api });
    const button = slots.dockButtons[0];
    expect(button?.visibleWhen(NORMAL)).toBe(true);
    expect(button?.visibleWhen(MEMORY)).toBe(false);
  });

  it('refuses to register the same pieces twice and keeps the first set', () => {
    const slots = createFakeSlots();
    const api = createFakeFlowersApi().api;
    expect(registerU4GuestPieces(slots, { api }).ok).toBe(true);
    expect(registerU4GuestPieces(slots, { api })).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE_ID' },
    });
    expect(slots.dockButtons).toHaveLength(2);
    expect(slots.layers).toHaveLength(1);
  });

  it('registers no dock button and no garden layer when INT-001 is not approved (BR7.1)', () => {
    const { 'INT-001': _flower, ...withoutFlower } = APPROVED_ASSETS;
    const slots = createFakeSlots({ approved: withoutFlower });
    expect(registerU4GuestPieces(slots, { api: createFakeFlowersApi().api }).ok).toBe(true);
    expect(slots.dockButtons).toEqual([]);
    expect(slots.layers).toEqual([]);
  });
});
