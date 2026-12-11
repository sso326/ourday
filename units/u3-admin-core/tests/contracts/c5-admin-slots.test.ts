// C5 admin console slots (owner U3): tab and record-count registration, duplicates, order (BR5.1).
import { describe, expect, it } from 'vitest';
import { ok } from '@contracts/common';
import type { AdminTabComponent } from '@contracts/admin-console-slots';
import { createAdminTabRegistry } from '../../client/tab-registry';
import { createGuestRecordCountRegistry } from '../../server/console/guest-record-counts';

const Piece: AdminTabComponent = () => null;
const tab = (id: string, order: number, label = id) => ({ id, order, label, component: Piece });
const counter = (id: string, order: number, counts: Record<string, number> = {}) => ({
  id,
  order,
  label: id,
  countByGuest: async () => ok(counts),
});

describe('C5 adminTab registration', () => {
  it('registers tabs and lists them by order, then id', () => {
    const registry = createAdminTabRegistry();
    for (const t of [tab('photos', 50), tab('guests', 30), tab('mode', 10), tab('messages', 50)]) {
      expect(registry.registerAdminTab(t)).toEqual({ ok: true, value: undefined });
    }
    expect(registry.tabs().map((t) => t.id)).toEqual(['mode', 'guests', 'messages', 'photos']);
  });

  it('starts with the tabs it was created with', () => {
    const registry = createAdminTabRegistry([tab('guests', 30, '하객')]);
    expect(registry.tabs().map((t) => [t.id, t.label])).toEqual([['guests', '하객']]);
  });

  it('refuses a second tab with the same id with DUPLICATE_ID and keeps the first', () => {
    const registry = createAdminTabRegistry([tab('guests', 30, '하객')]);
    expect(registry.registerAdminTab(tab('guests', 1, '다른 하객'))).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE_ID' },
    });
    expect(registry.tabs()).toHaveLength(1);
    expect(registry.tabs()[0]?.label).toBe('하객');
  });

  it('refuses a malformed registration', () => {
    const registry = createAdminTabRegistry();
    for (const bad of [tab('', 1), tab('x', 1.5), tab('y', 1, '')]) {
      expect(registry.registerAdminTab(bad)).toMatchObject({
        ok: false,
        error: { code: 'INVALID_REGISTRATION' },
      });
    }
    expect(registry.tabs()).toEqual([]);
  });
});

describe('C5 guestRecordCount registration', () => {
  it('registers columns and lists them by order, then id', () => {
    const registry = createGuestRecordCountRegistry();
    expect(registry.registerGuestRecordCount(counter('photos', 50)).ok).toBe(true);
    expect(registry.registerGuestRecordCount(counter('messages', 40)).ok).toBe(true);
    expect(registry.registerGuestRecordCount(counter('flowers', 40)).ok).toBe(true);
    expect(registry.columns()).toEqual([
      { id: 'flowers', label: 'flowers' },
      { id: 'messages', label: 'messages' },
      { id: 'photos', label: 'photos' },
    ]);
  });

  it('refuses a duplicate id with DUPLICATE_ID', () => {
    const registry = createGuestRecordCountRegistry();
    registry.registerGuestRecordCount(counter('photos', 50));
    expect(registry.registerGuestRecordCount(counter('photos', 10))).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE_ID' },
    });
    expect(registry.columns()).toHaveLength(1);
  });

  it('calls only the registered columns with the listed guests', async () => {
    const registry = createGuestRecordCountRegistry();
    const seen: string[][] = [];
    registry.registerGuestRecordCount({
      id: 'flowers',
      order: 40,
      label: '꽃',
      countByGuest: async (ids) => {
        seen.push([...ids]);
        return ok({ g1: 2 });
      },
    });
    const result = await registry.countAll(['g1', 'g2']);
    expect(seen).toEqual([['g1', 'g2']]);
    expect(result).toEqual({
      columns: [{ id: 'flowers', label: '꽃' }],
      counts: { flowers: { g1: 2, g2: 0 } },
      partial: false,
    });
  });

  it('with nothing registered there are no columns and nothing is called', async () => {
    const registry = createGuestRecordCountRegistry();
    expect(await registry.countAll(['g1'])).toEqual({ columns: [], counts: {}, partial: false });
  });
});
