import { describe, expect, it } from 'vitest';
import { registerU5GuestPieces } from '../../client/register-guest-pieces';
import { createFakePhotosApi, createFakePrep } from './fake-api';
import { createFakeSlots } from './fake-slots';

const register = (slots = createFakeSlots()) => ({
  slots,
  result: registerU5GuestPieces(slots, {
    api: createFakePhotosApi().api,
    prep: createFakePrep(),
  }),
});

describe('C4 pieces registered by U5', () => {
  it('registers the album sheet without any wedding garden dock button', () => {
    const { slots, result } = register();
    expect(result.ok).toBe(true);
    expect(slots.dockButtons).toEqual([]);
    expect(slots.sheets.map((s) => s.id)).toEqual(['photos']);
    expect(slots.sheets[0]?.title).toBe('추억 앨범');
  });

  it('refuses to register the same id twice and keeps the first set', () => {
    const slots = createFakeSlots();
    expect(register(slots).result.ok).toBe(true);
    expect(register(slots).result).toMatchObject({ ok: false, error: { code: 'DUPLICATE_ID' } });
    expect(slots.dockButtons).toHaveLength(0);
    expect(slots.sheets).toHaveLength(1);
  });

  it('uses approved status icons, action icons and decorative album art', () => {
    const { slots } = register();
    expect(slots.assetCalls).toContainEqual({ id: 'UI-003', file: 'icon-photo.png' });
    expect(slots.assetCalls.some(c => c.id === 'MEM-003')).toBe(true);
    expect(slots.assetCalls.every((c) => ['UI-001', 'UI-003', 'UI-004', 'MEM-003'].includes(c.id))).toBe(true);
  });
});
