import { describe, expect, it } from 'vitest';
import {
  isValidSlot,
  nicknameMatches,
  sortGuestsNewestFirst,
  sortSlots,
} from '../../domain/admin-tabs';

describe('tab and column order (BR5.1)', () => {
  it('orders by order, then id', () => {
    const items = [
      { id: 'photos', order: 50 },
      { id: 'guests', order: 30 },
      { id: 'b', order: 40 },
      { id: 'a', order: 40 },
      { id: 'mode', order: 10 },
    ];
    expect(sortSlots(items).map((i) => i.id)).toEqual(['mode', 'guests', 'a', 'b', 'photos']);
    expect(items[0]?.id).toBe('photos');
  });

  it('checks a registration shape', () => {
    expect(isValidSlot({ id: 'guests', order: 30, label: '하객' })).toBe(true);
    expect(isValidSlot({ id: ' ', order: 30, label: '하객' })).toBe(false);
    expect(isValidSlot({ id: 'x', order: 1.5, label: '하객' })).toBe(false);
    expect(isValidSlot({ id: 'x', order: 1, label: '' })).toBe(false);
  });
});

describe('guest search and order (BR5.3)', () => {
  it('matches a part of the nickname, any case and Unicode form', () => {
    expect(nicknameMatches('민지', '민')).toBe(true);
    expect(nicknameMatches('Minji', 'MIN')).toBe(true);
    expect(nicknameMatches('민지'.normalize('NFD'), '민지')).toBe(true);
    expect(nicknameMatches('하늘', '민')).toBe(false);
  });

  it('a blank query matches everyone', () => {
    expect(nicknameMatches('하늘', '  ')).toBe(true);
  });

  it('lists later guests first, the same time by guestId', () => {
    const guests = [
      { guestId: 'b', createdAt: '2027-01-01T00:00:00.000Z' },
      { guestId: 'c', createdAt: '2027-01-02T00:00:00.000Z' },
      { guestId: 'a', createdAt: '2027-01-01T00:00:00.000Z' },
    ];
    expect(sortGuestsNewestFirst(guests).map((g) => g.guestId)).toEqual(['c', 'a', 'b']);
  });
});
