// C4 pieces U5 registers in the guest app: one "사진" dock button without an icon and
// one sheet, each once; the button is shown in every mode ([Q4] C, and in Memory Garden as
// "사진 보기" since U7 BR2.2; memory-mode.test.tsx checks that part).
// Written before the U5 implementation (plan Step 7). Lives under tests/client, not
// tests/contracts, because it loads U5 screen pieces (DOM code stays out of the Node
// typecheck), the same way U4's C4 test does.
import { describe, expect, it } from 'vitest';
import type { GardenState } from '@contracts/garden-state';
import { registerU5GuestPieces } from '../../client/register-guest-pieces';
import { createFakePhotosApi, createFakePrep } from './fake-api';
import { createFakeSlots } from './fake-slots';

const NORMAL = { mode: 'normal', photoUploadsOpen: true } as GardenState;
const FESTIVAL = { ...NORMAL, mode: 'festival' } as GardenState;
const MEMORY = { ...NORMAL, mode: 'memory' } as GardenState;
const PAUSED = { ...NORMAL, photoUploadsOpen: false } as GardenState;

const register = (slots = createFakeSlots()) => ({
  slots,
  result: registerU5GuestPieces(slots, {
    api: createFakePhotosApi().api,
    prep: createFakePrep(),
  }),
});

describe('C4 pieces registered by U5', () => {
  it('registers one dock button "사진" and one sheet, both with id photos', () => {
    const { slots, result } = register();
    expect(result.ok).toBe(true);
    expect(slots.dockButtons.map((b) => b.id)).toEqual(['photos']);
    expect(slots.sheets.map((s) => s.id)).toEqual(['photos']);
    expect(slots.dockButtons[0]).toMatchObject({ label: '사진 올리기', opensSheet: 'photos' });
  });

  it('passes no icon (no photo icon is approved yet) and comes after the U4 flower button', () => {
    const { slots } = register();
    const button = slots.dockButtons[0];
    expect(button?.icon).toBeUndefined();
    expect(button?.iconFrame).toBeUndefined();
    expect(button?.order).toBeGreaterThan(40);
  });

  it('shows the button in every mode, also while uploads are paused and in Memory Garden (U7 BR2.2)', () => {
    const { slots } = register();
    const button = slots.dockButtons[0];
    expect(button?.visibleWhen(NORMAL)).toBe(true);
    expect(button?.visibleWhen(FESTIVAL)).toBe(true);
    expect(button?.visibleWhen(PAUSED)).toBe(true);
    expect(button?.visibleWhen(MEMORY)).toBe(true);
  });

  it('refuses to register the same id twice and keeps the first set', () => {
    const slots = createFakeSlots();
    expect(register(slots).result.ok).toBe(true);
    expect(register(slots).result).toMatchObject({ ok: false, error: { code: 'DUPLICATE_ID' } });
    expect(slots.dockButtons).toHaveLength(1);
    expect(slots.sheets).toHaveLength(1);
  });

  it('uses approved status icons and decorative empty-album art', () => {
    const { slots } = register();
    expect(slots.assetCalls.every((c) => ['UI-001', 'UI-004'].includes(c.id))).toBe(true);
  });
});
